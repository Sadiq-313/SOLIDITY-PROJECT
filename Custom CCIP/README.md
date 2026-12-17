# Sadiq Cross-Chain Bridge — Burn & Mint

A cross-chain token bridge built from scratch: tokens are **burned**
on the source chain and **minted** on the destination chain, with an
authorized relayer carrying each transfer across.

## How burn/mint bridges work

A token cannot literally move between two blockchains — each chain
only knows its own state. Burn/mint bridges solve this by keeping the
*total* supply constant across both chains:

1. The user calls `bridgeTokens(amount, destinationReceiver)` on the
   **SourceBridge**. Their tokens are burned on the source chain, and
   a `TokensBridged` event is emitted with a unique transfer ID.
2. A **relayer** — an off-chain program watching the source chain —
   sees the event.
3. The relayer calls `completeTransfer(transferId, receiver, amount)`
   on the **DestinationBridge**, which mints the same amount to the
   receiver on the destination chain.
4. The destination bridge records the transfer ID as processed, so
   the same transfer can never be minted twice (replay protection).

Burned on one side, minted on the other: the combined supply across
both chains never changes.

## Trust assumption — read this honestly

This design **trusts the relayer**. The DestinationBridge cannot
verify by itself what happened on the source chain; it only knows
that the authorized relayer called it. A dishonest or compromised
relayer could mint tokens without a matching burn.

That is acceptable for learning and testnets, but it is exactly the
weak point real bridges spend their complexity removing — with
light-client proofs, validator/multisig sets, or optimistic
verification with fraud proofs. If you take this further, replacing
the single trusted relayer is step one.

## Files

- `contracts/BridgeToken.sol` — Sadiq Bridge Token (SBT), ERC-20.
  Deployed on both chains. Only authorized bridge contracts (set by
  the owner with `setBridge`) can mint or burn.
- `contracts/SourceBridge.sol` — burns the caller's tokens and emits
  `TokensBridged` with a unique transfer ID
  (`keccak256(chainId, sender, receiver, amount, nonce)`).
  Owner can pause.
- `contracts/DestinationBridge.sol` — the relayer completes transfers
  here; processed IDs are marked before minting so replays revert.
  Owner can rotate the relayer and pause.
- `test/SadiqBridge.t.sol` — 8 Foundry tests (both chains simulated
  in one EVM with two token instances)
- `script/bridge-demo.js` — demo with 8 checks on one Anvil
- `script/relayer.js` — standalone relayer skeleton (event listener)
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

Run Anvil on port 8552 in one terminal and leave it running:

```
anvil --port 8552
```

Run the demo in another terminal:

```
node script/bridge-demo.js
```

It should end with **8/8 PASS** — user bridges 100 SBT (burned on
source), the relayer completes it (minted on destination), replay and
non-relayer attempts revert.

## How a real two-chain deployment would work

1. Deploy `BridgeToken` + `SourceBridge` on chain A, and
   `BridgeToken` + `DestinationBridge` on chain B. Give the source
   token the initial supply; the destination token starts at zero.
2. On each chain, the token owner authorizes its bridge:
   `token.setBridge(bridgeAddress, true)`.
3. Set the relayer address in the DestinationBridge constructor (or
   later with `setRelayer`). Fund the relayer wallet with gas money
   on the destination chain.
4. Copy `.env.example` to `.env` and fill in both RPC URLs, the
   relayer private key, and both bridge addresses. **Never share
   private keys and never push `.env` to GitHub.**
5. Run the relayer and leave it running:

```
node --env-file=.env script/relayer.js
```

6. Users bridge by calling `bridgeTokens(amount, receiver)` on the
   source chain; the relayer completes each transfer on the
   destination chain automatically.

`script/relayer.js` is a skeleton: a production relayer also needs
restart recovery (resume from a saved block), source-chain
confirmation waiting, retries, and monitoring.
