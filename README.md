# Teaching an agent to process payments

<img src="docs/infographic.png" alt="How the royalty payout agent works" width="480">

**In one line:** a payout agent pays music royalties in USDC on its own, but only inside four rules a human sets. Anything unusual waits for a person to approve.

I wanted to know what it really takes to let an agent move money. So I built one.

This is a personal learning project. It's a payout wallet for a made-up indie music label. An agent reads the month's royalty report and pays artists in USDC, but only inside rules the label sets. Anything unusual waits for a human.

It runs on a testnet, so no real money moves.

## The story

Sasha runs a small label. Every month she pays her artists their share of streaming, sync, and merch revenue. Today that's spreadsheets and bank transfers. I asked: what if an agent handled the routine payouts, and Sasha only stepped in when something looked off?

That only works if Sasha can trust it. So I started with the rules, not the agent.

## The rules

| # | Rule | What happens |
|---|------|--------------|
| 1 | Max per payout: 10 USDC | Bigger payouts wait for Sasha |
| 2 | Daily cap: 15 USDC | Anything past the cap waits for Sasha |
| 3 | Approved artists only | Unknown wallets are blocked outright |
| 4 | Unusual = human approval | Held payouts sit in a queue until Sasha approves |

The amounts are small on purpose, so every rule fires in a two-minute demo. In production I'd set limits from real data, like the size of a typical royalty payout and how much risk the label can absorb. Then I'd start below that and raise it as trust builds.

## What the agent does

Here's a sample run. The agent has four payouts on its list:

```
Streaming royalties: 6 USDC to Maya
  ✅ SENT (within all rules)

Sync license fee: 12 USDC to Maya
  ⏸️  HELD for human approval: over the 10 USDC per-payout limit

Merch revenue share: 10 USDC to Maya
  ⏸️  HELD for human approval: would pass the 15 USDC daily cap (already sent 6)

Unknown wallet: 2 USDC to 0x00000000...
  ⛔ BLOCKED: not an approved artist
```

Then Sasha reviews the queue and approves what she's comfortable with.

## Decisions I made

- **Hold, don't reject.** A big payout isn't wrong, it's just unusual. Holding it keeps the artist's money moving without giving the agent the final say.
- **Block unknown wallets outright.** There's no "maybe" for an address that isn't on the list.
- **Where should the rules live?** In the app for now. In v2 I'd want spending limits built into the wallet itself, so no agent could ever route around them.
- **Start low.** Trust is earned. Limits go up as the track record grows.

## What I'd build next

- Royalty statements artists can read
- An export for the label's accounting
- Tax forms for international artists
- Rules enforced at the wallet level, not just in the app

## The files

Plain Node.js scripts on Circle's [Developer-Controlled Wallets](https://developers.circle.com/) SDK.

| File | What it does |
|------|--------------|
| `setup.js` | Creates and registers your entity secret, saves it to `.env` |
| `create-wallets.js` | Creates two wallets: the label's treasury and one artist |
| `check-balance.js` | Shows each wallet's balance |
| `send-payout.js` | Sends one payout and watches it settle |
| `agent.js` | The agent: checks each payout against the rules, then sends, holds, or blocks |
| `export-showcase.js` | Exports public transaction data (already visible on-chain) to JSON |

## Tech stack

- **Node.js** (plain JavaScript, no framework)
- **Circle Developer-Controlled Wallets SDK** for wallets and transfers
- **USDC** stablecoin on the **Arc testnet**
- Simple JSON files for the payout ledger and the approval queue

## Run it yourself

You'll need Node 20.6+ and a free Circle developer account with a testnet API key.

```bash
npm install
cp .env.example .env          # add your testnet API key
npm run setup                 # creates your entity secret
npm run wallets               # creates the two wallets
# fund the Label Treasury wallet with testnet USDC from the faucet
npm run agent                 # let the agent run
npm run review                # see what's waiting for approval
node --env-file=.env agent.js approve 1
```

Your keys, entity secret, recovery file and wallet details stay on your machine. `.gitignore` keeps them out of git.

## A note

This is a personal learning project. It isn't affiliated with or endorsed by Circle. The label and artists are made up.

Built by Claudia McQuaid · [LinkedIn](https://www.linkedin.com/in/claudm121/)
