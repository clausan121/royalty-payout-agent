const fs = require('fs');
const { initiateDeveloperControlledWalletsClient } = require('@circle-fin/developer-controlled-wallets');

const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY,
  entitySecret: process.env.CIRCLE_ENTITY_SECRET,
});

async function main() {
  const { wallets } = JSON.parse(fs.readFileSync('wallets.json', 'utf8'));
  for (const w of wallets) {
    const res = await client.getWalletTokenBalance({ id: w.id });
    const balances = (res.data.tokenBalances || []).map((b) => `${b.amount} ${b.token.symbol}`);
    console.log(`${w.name}: ${balances.join(', ') || '0'}`);
  }
}

main().catch((err) => console.error('Something went wrong:', err.response?.data || err.message));
