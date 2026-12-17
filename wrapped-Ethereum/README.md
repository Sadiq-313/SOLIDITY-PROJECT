# Sadiq Wrapped Ether (SWETH)

Wrapped Ether: deposit ETH, receive an ERC-20 token 1:1, and unwrap
back to ETH whenever you want.

## Why wrapped ether exists

ETH is Ethereum's native currency, but it is **not** an ERC-20 token.
DeFi contracts — exchanges, lending pools, vaults — are written to
handle ERC-20 tokens with `transfer`, `approve` and `transferFrom`.
ETH does not have those functions, so it cannot be used in those
contracts directly.

Wrapping solves this: you lock ETH in this contract and receive
**SWETH**, a normal ERC-20 token backed 1:1 by the locked ETH. SWETH
can be transferred, approved and pooled like any other token. When
you want plain ETH again, you burn the SWETH and the contract sends
the ETH back.

The key invariant: **total SWETH supply always equals the ETH balance
held by the contract.** Tokens are only minted against ETH received
in the same call, and burned before ETH is sent back out, so every
SWETH is always redeemable for exactly 1 wei of ETH per token unit.

## How it works

- `deposit()` payable — wrap ETH, receive the same amount of SWETH.
- Plain ETH transfer to the contract — wraps automatically through
  `receive()`.
- `depositTo(address)` payable — wrap ETH and credit the SWETH to
  another address.
- `withdraw(amount)` — burn SWETH and receive the same amount of ETH
  back. Uses checks-effects-interactions: the burn happens before the
  ETH is sent with a low-level `call`, and if the send fails the
  whole call reverts.
- Everything else (`transfer`, `approve`, `transferFrom`, `balanceOf`)
  is standard ERC-20 from OpenZeppelin.
- Events: `Deposit`, `Withdrawal`, plus the ERC-20 `Transfer` event on
  mint, burn and transfer.

## Files

- `contracts/SadiqWrappedEther.sol` — the wrapping contract
  (OpenZeppelin ERC20 base)
- `test/SadiqWrappedEther.t.sol` — 9 Foundry tests
- `script/weth-demo.js` — demo with 7 checks on Anvil
- `script/deploy-sepolia.js` — Sepolia deploy (with deployer guard)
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
anvil --port 8549
```

Run the demo in another terminal:

```
node script/weth-demo.js
```

It should end with **7/7 PASS** — deposit, plain-send wrapping,
transfer, withdraw, depositTo, and the supply-equals-ETH-balance
check.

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
