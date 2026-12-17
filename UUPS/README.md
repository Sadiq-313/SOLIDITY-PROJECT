# SadiqCounter — UUPS Upgradeable Proxy

A counter that lives behind a UUPS proxy: V1 counts by 1, then the
same proxy is upgraded to V2, which counts by a step and adds new
functions — without losing the stored count or changing address.

## How UUPS works

- The **proxy** (OpenZeppelin `ERC1967Proxy`) holds the storage and
  the address users interact with. It delegates every call to the
  current implementation contract.
- The **implementation** (`SadiqCounterV1`, later `SadiqCounterV2`)
  holds the code. In UUPS, the upgrade function itself lives in the
  implementation, and `_authorizeUpgrade` decides who may upgrade —
  here, only the owner.
- Because the proxy's storage is separate from the code, swapping
  the implementation keeps all data: count and owner survive.
- There is no constructor logic for the proxy's state. Instead,
  `initialize()` runs once through the proxy, and the implementation
  locks itself with `_disableInitializers()` so nobody can initialize
  it directly.
- V2 inherits V1 and only **appends** a new variable (`step`). New
  variables always go at the end — reordering inherited storage
  would corrupt the proxy's data. `initializeV2()` (a reinitializer)
  sets the new variable during the upgrade transaction.

## Files

- `contracts/SadiqCounterV1.sol` — V1: count, increment, setCount
- `contracts/SadiqCounterV2.sol` — V2: step, decrement, incrementBy
- `test/SadiqCounter.t.sol` — 8 Foundry tests
- `script/uups-demo.js` — demo with 6 checks on Anvil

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
node script/uups-demo.js
```

It should end with **6/6 PASS**: V1 counts 10 → 11, the proxy
upgrades to V2 at the same address with the count preserved, V2
increments by step (11 → 16), the new functions work, and a
non-owner upgrade attempt reverts.
