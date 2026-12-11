const crypto = require('crypto');
const fs = require('fs');
const { registerEntitySecretCiphertext } = require('@circle-fin/developer-controlled-wallets');

async function main() {
  // Make a random secret: your half of custody
  const entitySecret = crypto.randomBytes(32).toString('hex');

  // Register it with Circle (it also saves a recovery file here)
  await registerEntitySecretCiphertext({
    apiKey: process.env.CIRCLE_API_KEY,
    entitySecret,
    recoveryFileDownloadPath: './',
  });

  // Save the secret in your private .env file
  fs.appendFileSync('.env', `\nCIRCLE_ENTITY_SECRET=${entitySecret}\n`);
  console.log('Done! Entity secret registered and saved.');
}

main().catch((err) => console.error('Something went wrong:', err.message));
