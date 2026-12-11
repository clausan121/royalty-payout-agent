const fs = require('fs');
const { initiateDeveloperControlledWalletsClient } = require('@circle-fin/developer-controlled-wallets');
const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET,
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const amount = process.argv[2] || '10';
  const { wallets } = JSON.parse(fs.readFileSync('wallets.json', 'utf8'));
  const label = wallets.find((w) => w.name === 'Label Treasury');
  const artist = wallets.find((w) => w.name === 'Artist: Maya');

  // Find the USDC token in the label's wallet
  const bal = await client.getWalletTokenBalance({ id: label.id });
  const usdc = (bal.data.tokenBalances || []).find((b) => b.token.symbol === 'USDC');
  if (!usdc) throw new Error('No USDC in Label Treasury. Fund it from the faucet first.');

  // Ask Circle to send the payout
  const tx = await client.createTransaction({
    walletId: label.id,
    tokenId: usdc.token.id,
    destinationAddress: artist.address,
    amount: [amount],
    fee: { type: 'level', config: { feeLevel: 'MEDIUM' } },
    refId: 'Royalty payout: Maya',
  });
  const txId = tx.data.id;
  console.log(`Payout of ${amount} USDC requested. Status: ${tx.data.state}`);

  // Watch it move through its states until it's final
  let last = tx.data.state;
  for (let i = 0; i < 40; i++) {
    await sleep(3000);
    const t = (await client.getTransaction({ id: txId })).data.transaction;
    if (t.state !== last) { console.log(`Status: ${t.state}`); last = t.state; }
    if (['COMPLETE', 'FAILED', 'CANCELLED', 'DENIED'].includes(t.state)) {
      if (t.txHash) console.log(`Transaction hash: ${t.txHash}`);
      if (t.errorReason) console.log(`Reason: ${t.errorReason}`);
      return;
    }
  }
  console.log('Still processing. Run check-balance.js in a minute.');
}

main().catch((err) => console.error('Something went wrong:', err.response?.data || err.message));
