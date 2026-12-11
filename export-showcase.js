const fs = require('fs');
const { initiateDeveloperControlledWalletsClient } = require('@circle-fin/developer-controlled-wallets');
const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET,
});

async function main() {
  const { wallets } = JSON.parse(fs.readFileSync('wallets.json', 'utf8'));
  const res = await client.listTransactions({ walletIds: wallets.map((w) => w.id), pageSize: 50 });
  const seen = new Set();
  // Keep only public facts: everything here is already visible on the blockchain
  const transactions = (res.data.transactions || [])
    .filter((t) => !seen.has(t.id) && seen.add(t.id))
    .map((t) => ({
      date: t.firstConfirmDate || t.createDate,
      from: t.sourceAddress,
      to: t.destinationAddress,
      amount: (t.amounts || [])[0],
      state: t.state,
      note: t.refId || '',
      networkFee: t.networkFee,
      txHash: t.txHash,
    }));
  const out = {
    blockchain: 'ARC-TESTNET',
    wallets: wallets.map((w) => ({ name: w.name, address: w.address })),
    transactions,
  };
  fs.writeFileSync('showcase-data.json', JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((err) => console.error('Something went wrong:', err.response?.data || err.message));
