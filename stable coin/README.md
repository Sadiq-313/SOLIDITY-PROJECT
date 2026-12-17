# Sadiq Stablecoin Engine — UUPS Upgrade With a Minting Fee

A collateral-backed stablecoin engine that starts life as **V1**
(fee-free minting) and is then upgraded **in place** to **V2**, where
minting charges a flat $1 fee. The proxy address never changes, and
every user's collateral and debt records survive the upgrade.

## Concept

- Deposit collateral (mock WETH locally) and mint **SSUSD**
  (Sadiq Stable Dollar) against it.
- Collateral is priced through a Chainlink-style feed. The
  liquidation threshold is 50%, so positions must stay at least 200%
  collateralized: $2000 of collateral can back at most $1000 of debt.
- **Health factor** = (collateral value × 50%) / debt. Below 1.0 the
  position can be liquidated: a liquidator repays part of the debt and
  receives that value in collateral plus a 10% bonus.
- **V1** mints with no fee. After the **UUPS upgrade to V2**, every
  mint charges a fee worth **$1 of collateral**, taken from the
  minter's deposited collateral and sent to a treasury. The health
  factor is still enforced after the fee is deducted.

## UUPS in plain words

There are two contracts: a **proxy** that holds all the state
(balances, debt records) and an **implementation** that holds the
logic. Users always talk to the proxy; it delegatecalls the
implementation, so the logic runs against the proxy's storage.

In UUPS, the upgrade function lives **in the implementation itself**
(`upgradeToAndCall`), not in the proxy. Only the owner can authorize
an upgrade, and the new implementation must prove it is
UUPS-compatible (ERC-1822 `proxiableUUID`) or the upgrade is refused —
that prevents accidentally bricking upgradeability.

Storage layout is the critical rule: V2 keeps every V1 variable in
exactly the same order and only **appends** new ones (`treasury`,
`mintFeeUsd`). That is why records survive: the new code reads the
same slots the old code wrote. Setup happens through
`initialize` / `initializeV2` (reinitializer) instead of constructors,
because constructors run in the implementation's context, not the
proxy's.

This project implements its UUPS base by hand (`SadiqUUPS` in
`SadiqEngineV1.sol`) using only the OpenZeppelin contracts package —
ERC1967Proxy, ERC1967Utils and Initializable — with no
contracts-upgradeable dependency.

## Files

- `contracts/SadiqStableCoin.sol` — SSUSD ERC-20; only its owner (the
  engine proxy) can mint; burning uses the allowance pattern
- `contracts/SadiqEngineV1.sol` — engine V1 + the hand-written UUPS base
- `contracts/SadiqEngineV2.sol` — V2: inherits V1, appends treasury/fee,
  overrides `mintStable` to charge the fee
- `contracts/mocks/MockCollateral.sol` — mock WETH (public mint)
- `contracts/mocks/MockPriceFeed.sol` — Chainlink-style feed, 8 decimals
- `test/SadiqStableUpgrade.t.sol` — 9 Foundry tests
- `script/stable-demo.js` — Anvil demo: V1 mint, upgrade, V2 fee mint

## Local run

Install dependencies the first time (lib/ is not pushed to GitHub):

```
forge install OpenZeppelin/openzeppelin-contracts@v5.4.0 --no-commit --no-git
forge install foundry-rs/forge-std --no-commit --no-git
npm install
```

Build and test:

```
forge build
forge test
```

Demo (Anvil on port 8550):

```
anvil --port 8550
node script/stable-demo.js
```

Expected: **6/6 PASS** — fee-free V1 mint, upgrade with records
preserved, then a V2 mint that sends 0.0005 mWETH ($1 at $2000/ETH)
to the treasury.

## Sepolia note

There is deliberately no deploy script: a real deployment needs real
collateral (actual WETH), a real Chainlink ETH/USD feed address, and
careful key handling for the owner who can authorize upgrades. The
mocks in this repo are for local testing only — never deploy them as
real collateral or a real price source.
