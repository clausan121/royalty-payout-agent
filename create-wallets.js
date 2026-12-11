const fs = require('fs');
const { initiateDeveloperControlledWalletsClient } = require('@circle-fin/developer-controlled-wallets');

// Connect to Circle with your two secrets from .env
const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET,
});

async function main() {
  // 1. A wallet set groups related wallets, like one company account
  const setRes = await client.createWalletSet({ name: 'Indie Label Payouts' });
  const walletSetId = setRes.data.walletSet.id;
  console.log('Wallet set created:', walletSetId);

  // 2. Create two wallets on Arc testnet: the label's treasury and one artist
  const walletRes = await client.createWallets({
    walletSetId,
    blockchains: ['ARC-TESTNET'],
    count: 2,
    metadata: [{ name: 'Label Treasury' }, { name: 'Artist: Maya' }],
  });

  const wallets = walletRes.data.wallets.map((w) => ({
    name: w.name,
    id: w.id,
    address: w.address,
    blockchain: w.blockchain,
  }));

  // 3. Save the wallet details so the next scripts can use them
  fs.writeFileSync('wallets.json', JSON.stringify({ walletSetId, wallets }, null, 2));
  console.table(wallets);
}

main().catch((err) => console.error('Something went wrong:', err.response?.data || err.message));
