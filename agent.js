const fs = require('fs');
const { initiateDeveloperControlledWalletsClient } = require('@circle-fin/developer-controlled-wallets');
const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET,
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { wallets } = JSON.parse(fs.readFileSync('wallets.json', 'utf8'));
const label = wallets.find((w) => w.name === 'Label Treasury');
const maya = wallets.find((w) => w.name === 'Artist: Maya');

// ===== YOUR RULES (the label's policy) =====
const POLICY = {
  maxPerPayout: 10,                 // Rule 1
  dailyCap: 15,                     // Rule 2
  approvedArtists: { [maya.address]: 'Maya' }, // Rule 3
  overLimit: 'HOLD_FOR_HUMAN',      // Rule 4
};

// The agent's to-do list: payouts it wants to make from this month's royalty report
const REQUESTS = [
  { artist: maya.address, amount: 6, note: 'Streaming royalties' },
  { artist: maya.address, amount: 12, note: 'Sync license fee' },
  { artist: maya.address, amount: 10, note: 'Merch revenue share' },
  { artist: '0x000000000000000000000000000000000000dEaD', amount: 2, note: 'Unknown wallet' },
];

// Simple files to remember what was paid today and what's waiting for a human
const today = new Date().toISOString().slice(0, 10);
const load = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d);
const save = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2));
const ledger = load('ledger.json', {});
const held = load('held.json', []);
const paidToday = () => ledger[today] || 0;

async function send(to, amount, note) {
  const bal = await client.getWalletTokenBalance({ id: label.id });
  const usdc = (bal.data.tokenBalances || []).find((b) => b.token.symbol === 'USDC');
  if (!usdc || Number(usdc.amount) < amount) throw new Error('Not enough USDC in Label Treasury. Top up at the faucet.');
  const tx = await client.createTransaction({
    walletId: label.id, tokenId: usdc.token.id, destinationAddress: to,
    amount: [String(amount)], fee: { type: 'level', config: { feeLevel: 'MEDIUM' } }, refId: note,
  });
  for (let i = 0; i < 40; i++) {
    await sleep(3000);
    const t = (await client.getTransaction({ id: tx.data.id })).data.transaction;
    if (['COMPLETE', 'FAILED', 'CANCELLED', 'DENIED'].includes(t.state)) return t.state;
  }
  return 'STILL PROCESSING';
}

// Check one request against the rules. Returns SEND, HOLD, or BLOCK with a reason.
function check(req) {
  if (!POLICY.approvedArtists[req.artist]) return ['BLOCK', 'not an approved artist'];
  if (req.amount > POLICY.maxPerPayout) return ['HOLD', `over the ${POLICY.maxPerPayout} USDC per-payout limit`];
  if (paidToday() + req.amount > POLICY.dailyCap) return ['HOLD', `would pass the ${POLICY.dailyCap} USDC daily cap (already sent ${paidToday()})`];
  return ['SEND', 'within all rules'];
}

async function runAgent() {
  console.log(`Agent starting. Policy: max ${POLICY.maxPerPayout}/payout, ${POLICY.dailyCap}/day, approved artists only.\n`);
  for (const req of REQUESTS) {
    const who = POLICY.approvedArtists[req.artist] || req.artist.slice(0, 10) + '...';
    const [decision, reason] = check(req);
    console.log(`${req.note}: ${req.amount} USDC to ${who}`);
    if (decision === 'SEND') {
      const state = await send(req.artist, req.amount, req.note);
      if (state === 'COMPLETE') { ledger[today] = paidToday() + req.amount; save('ledger.json', ledger); }
      console.log(`  ✅ SENT (${reason}). Status: ${state}\n`);
    } else if (decision === 'HOLD') {
      held.push({ ...req, who, reason });
      save('held.json', held);
      console.log(`  ⏸️  HELD for human approval: ${reason}\n`);
    } else {
      console.log(`  ⛔ BLOCKED: ${reason}\n`);
    }
  }
  console.log(`Sent today: ${paidToday()} USDC. Waiting for approval: ${held.length}.`);
  if (held.length) console.log('To review: node --env-file=.env agent.js review');
}

function review() {
  if (!held.length) return console.log('Nothing waiting for approval.');
  held.forEach((h, i) => console.log(`${i + 1}. ${h.amount} USDC to ${h.who} (${h.note}). Held because: ${h.reason}`));
  console.log('\nTo approve one: node --env-file=.env agent.js approve 1');
}

async function approve(n) {
  const h = held[n - 1];
  if (!h) return console.log('No held payout with that number.');
  console.log(`Human approved: ${h.amount} USDC to ${h.who}. Sending...`);
  const state = await send(h.artist, h.amount, h.note);
  if (state === 'COMPLETE') { ledger[today] = paidToday() + h.amount; save('ledger.json', ledger); }
  held.splice(n - 1, 1);
  save('held.json', held);
  console.log(`Status: ${state}`);
}

const [cmd, arg] = process.argv.slice(2);
const run = cmd === 'review' ? async () => review() : cmd === 'approve' ? () => approve(Number(arg)) : runAgent;
run().catch((err) => console.error('Something went wrong:', err.response?.data || err.message));
