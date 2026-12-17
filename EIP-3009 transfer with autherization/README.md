# SadiqDollar (SDLR) — EIP-3009 Transfer With Authorization

An ERC-20 token where the holder signs a transfer authorization
off-chain and a relayer submits it on-chain and pays the gas. The
holder needs no ETH at all — this is how USDC gasless payments work.

## How it works

- The holder signs an EIP-712 authorization containing the recipient,
  amount, validity window (`validAfter` / `validBefore`) and a unique
  nonce. Signing is off-chain and costs no gas.
- Anyone (a relayer) submits it with `transferWithAuthorization`.
  The contract verifies the signature, the time window, the balance
  and that the nonce was never used, then moves the tokens and marks
  the nonce as used.
- `receiveWithAuthorization` is the same, but only the payee can
  submit it — this stops a relayer from front-running the payment.
- `cancelAuthorization` lets the holder cancel an authorization
  before it is used.

It reverts when: the same authorization is replayed, it is submitted
after expiry or before its validity start, any signed field (like the
amount) is changed, the signer is wrong, or the balance is too low.

Token: **Sadiq Dollar (SDLR)**, 6 decimals like USDC. The owner is
whoever deploys it — in the local demo that is an Anvil test account;
on Sepolia it is my own address, and the deploy script checks that
the key really belongs to that address before deploying.

## Files

- `contracts/SadiqDollar.sol` — token contract (OpenZeppelin ERC20 +
  EIP712 + ECDSA + Ownable)
- `test/SadiqDollar.t.sol` — 8 Foundry tests
- `script/eip3009-demo.js` — demo with 9 checks on Anvil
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
anvil
```

Run the demo in another terminal:

```
node script/eip3009-demo.js
```

It should end with **9/9 PASS** — including proof that the holder's
ETH balance does not change: the holder pays zero gas.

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
stops before deploying. After deployment it prints the contract
address and an Etherscan link.
