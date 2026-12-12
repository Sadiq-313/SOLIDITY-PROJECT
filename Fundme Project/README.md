# Sadiq FundMe — Crowdfunding Contract

People send ETH (worth at least **$5** — checked through the Chainlink
ETH/USD price feed), and the owner can withdraw all of it.

## Files

- `contracts/SadiqFundMe.sol` — main contract: `fund()`, `withdraw()`,
  `cheaperWithdraw()`, `receive()`/`fallback()` (plain ETH transfers
  count as funding too)
- `contracts/PriceConverter.sol` — library that converts an ETH amount
  to USD
- `contracts/AggregatorV3Interface.sol` — the Chainlink feed interface
  (no package install needed, the ABI is the same)
- `contracts/mocks/MockV3Aggregator.sol` — a fake feed for local testing
- `script/fund-me-demo.js` — 7 self-checks on Anvil

The price feed is passed to the constructor (not hardcoded), so the
same contract runs everywhere:

- **Anvil (local):** pass the MockV3Aggregator address (the demo script
  does this itself)
- **Sepolia:** the real Chainlink ETH/USD feed
  `0x694AA1769357215DE4FAC081bf1f309aDC325306`

## Run locally

1. `forge build`
2. `npm install` (first time only)
3. `anvil` in a separate terminal
4. `node script/fund-me-demo.js` — expected **7/7 PASS**

In the mock feed ETH = $2000, so the minimum fund of $5 equals
0.0025 ETH.

## How it works

- `fund()` accepts ETH only if its USD value is at least $5, records
  the funder and the amount, and emits a `Funded` event.
- Plain ETH transfers hit `receive()`/`fallback()`, which route into
  `fund()` — so the $5 minimum applies there too.
- Only the owner can call `withdraw()` / `cheaperWithdraw()`, which
  reset every funder's recorded amount and send the full balance to
  the owner using a low-level `call`.
