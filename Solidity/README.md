# Sadiq Solidity Basics — Value Store + Types Practice

The starting point of Solidity: storing a value on-chain, reading it,
updating it, and practicing the language's core data types. Built from
scratch with Foundry.

## What this is

**SadiqValueStore** is the simplest possible on-chain storage: one
number set at deployment, `getValue()` to read it, and
`updateValue(newValue)` to change it. Every update emits a
`ValueUpdated` event (who changed it, from what, to what) and bumps an
`updateCount` counter, so the full history of changes is visible
on-chain.

The practice contracts cover the types you will use in every project:

- **SadiqIntegerTypes** — `uint8`, `uint256`, `int256`, min/max values
  via `type()`, and overflow-safe arithmetic (Solidity 0.8+ reverts on
  overflow automatically).
- **SadiqEnum** — a `Status` enum (Pending, Active, Paused, Closed)
  with functions to advance and read the state.
- **SadiqTypes** — `bool`, `address`, `string`, `bytes32`, arrays
  (push/get/length), mappings (set/get) and structs (create/read).

## Files

- `contracts/SadiqValueStore.sol` — the main value store contract
- `contracts/practice/SadiqIntegerTypes.sol` — integer types practice
- `contracts/practice/SadiqEnum.sol` — enum practice
- `contracts/practice/SadiqTypes.sol` — core types practice
- `test/SadiqValueStore.t.sol` — 5 Foundry tests
- `script/value-demo.js` — demo with 5 checks on Anvil
- `script/deploy-sepolia.js` — Sepolia deploy (with owner guard)
- `foundry.toml`, `remappings.txt`, `package.json`, `.env.example`

## Local check

Install the dependencies the first time (lib/ is not pushed to GitHub):

```
forge install OpenZeppelin/openzeppelin-contracts@v5.4.0 --no-commit --no-git
forge install foundry-rs/forge-std --no-commit --no-git
npm install
```

Then:

```
forge build
forge test
```

Run Anvil in one terminal and leave it running:

```
anvil --port 8546
```

Run the demo in another terminal:

```
node script/value-demo.js
```

It should end with **5/5 PASS**.

## Sepolia deploy

1. Copy `.env.example` to `.env` and fill in `SEPOLIA_RPC_URL` and
   your `PRIVATE_KEY`. Never share the key, and never push `.env`.
2. The wallet needs Sepolia ETH (available from a faucet).
3. Run:

```
node --env-file=.env script/deploy-sepolia.js
```

The script first checks that the deployer is my address
`0x9795594b3a7fe56745c1653bDf94D643E3a4C29` — with the wrong key it
stops before deploying. The contract deploys with an initial value of
10, and the script prints the contract address and an Etherscan link.
