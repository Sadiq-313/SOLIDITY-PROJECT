# Sadiq Delegatecall — Logic Code, Proxy Storage

A minimal delegatecall proxy: the proxy holds the storage, the logic
contract holds the code, and `delegatecall` runs the logic code
against the proxy's storage. This is the mechanism behind
upgradeable proxy designs.

## The idea

- `SadiqLogic` contains the code: `setNumber`, `setMessage`, and a
  `lastCaller` record.
- `SadiqProxy` declares the **same storage variables in the same
  order** and delegates calls to the logic contract.
- With `delegatecall`, the logic code writes to the **proxy's**
  storage, and `msg.sender` is still the original caller.
- With a regular `call`, the logic contract's own storage changes
  and it sees the proxy as `msg.sender`. The demo shows both.
- `SadiqLogicV2` adds `increment()` and `doubleNumber()`. Pointing
  the proxy at V2 upgrades its behavior while the stored number and
  message stay exactly where they are.

The storage layout rule is the critical part: if the proxy and logic
layouts do not match, delegated writes land in the wrong slots and
corrupt state.

## Files

- `contracts/SadiqLogic.sol` — logic contract (V1)
- `contracts/SadiqLogicV2.sol` — upgraded logic with new functions
- `contracts/SadiqProxy.sol` — delegatecall proxy
- `test/SadiqProxy.t.sol` — 7 Foundry tests
- `script/delegatecall-demo.js` — demo with 6 checks on Anvil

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
anvil
```

Run the demo in another terminal:

```
node script/delegatecall-demo.js
```

It should end with **6/6 PASS**: delegatecall writes proxy storage
with the original sender preserved, a regular call writes logic
storage with the proxy as sender, and after upgrading to V2 the new
`increment()` works on the same stored data.
