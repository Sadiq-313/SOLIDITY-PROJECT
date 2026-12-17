# SadiqCCIPSender — Cross-Chain Token Sender (CCIP-style)

Send ERC-20 tokens to another chain through a Chainlink CCIP-style
router, paying the fee in LINK — with a local mock router so the full
flow is testable on Anvil without real CCIP.

## What CCIP is

Chainlink CCIP (Cross-Chain Interoperability Protocol) moves tokens
and messages between blockchains. Your contract on the source chain
calls the CCIP **router** contract with a message (receiver, token
amounts, fee token). The router locks/burns the tokens on the source
chain, Chainlink's network carries the message, and the tokens are
released/minted to the receiver on the destination chain. Every send
returns a **message ID** you can track. The fee is usually paid in
LINK. Destination chains are identified by **chain selectors**
(uint64 IDs, not chain IDs).

## How this project works

- `SadiqCCIPSender` is constructed with the router address and the
  LINK token address.
- The owner **allowlists** destination chain selectors with
  `allowlistDestinationChain(selector, true)`. Sends to any other
  chain revert — a safety rail against sending to the wrong chain.
- `quoteFee(selector, receiver, token, amount)` asks the router what
  the LINK fee will be.
- `sendTokens(selector, receiver, token, amount)` pulls the token
  amount and the LINK fee from the caller (approve this contract for
  both first), approves the router, calls `router.ccipSend(...)`,
  and emits `TokensSent` with the returned message ID.
- The CCIP message shapes (`EVM2AnyMessage`, `EVMTokenAmount`,
  `IRouterClient`) are defined locally in the contract, mirroring
  Chainlink's `Client` library — no Chainlink package needed.
- Locally, `MockCCIPRouter` stands in for the real router: fixed
  0.01 LINK fee, pulls tokens + fee, and simulates destination
  delivery by crediting a `receivedBalances` ledger. `MockERC20`
  plays both LINK and the bridged token.

## Files

- `contracts/SadiqCCIPSender.sol` — sender contract + CCIP-style
  interfaces
- `contracts/mocks/MockCCIPRouter.sol` — local router simulation
- `contracts/mocks/MockERC20.sol` — generic mintable ERC-20 mock
- `test/SadiqCCIPSender.t.sol` — 7 Foundry tests
- `script/ccip-demo.js` — demo with 7 checks on Anvil
- `foundry.toml`, `remappings.txt`, `package.json`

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
anvil --port 8551
```

Run the demo in another terminal:

```
node script/ccip-demo.js
```

It should end with **7/7 PASS**.

## Going to a real network (e.g. Sepolia)

There is deliberately no deploy script with hardcoded addresses,
because real CCIP values must come from the official Chainlink CCIP
documentation — router address, LINK token address, destination
chain selectors, and which tokens are supported on which lanes all
change over time. The steps are:

1. Look up the CCIP router and LINK addresses for your source chain
   (e.g. Ethereum Sepolia) in the Chainlink CCIP docs.
2. Deploy `SadiqCCIPSender(router, linkToken)` with those addresses.
3. Allowlist the destination chain selector from the docs (e.g. the
   Polygon Amoy selector if sending Sepolia -> Amoy). The selector
   in the demo/tests is an example value for local testing only.
4. Make sure the token you send is actually supported by CCIP on
   that lane, and that the receiver address is correct — cross-chain
   sends cannot be undone.
5. Fund the sender wallet with the token plus LINK for fees, approve
   the sender contract for both, call `quoteFee`, then `sendTokens`,
   and track the returned message ID in the CCIP Explorer.

The owner is whoever deploys the contract, and only the owner can
change the destination allowlist.
