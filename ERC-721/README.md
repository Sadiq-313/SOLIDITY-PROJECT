# SadiqNFT (SNFT) — ERC-721 NFT

A brand-new project, built from scratch. No code from any previous
project was used.

## What this is

An ERC-721 NFT collection. In ERC-20 every token is identical, but in
an NFT collection every token is **unique** — each one has its own
tokenId (#1, #2, #3...) and its own metadata URI (a link to its image
and details).

- Only the **owner** can mint, and every NFT gets a URI.
- The collection has a fixed limit (set at deploy time, 1000 in the
  demo) — once the limit is reached, further minting reverts.
- `ownerOf(tokenId)` tells you who owns an NFT.
- The owner can send an NFT with `transferFrom`; `approve` grants
  permission for a single NFT and `setApprovalForAll` for all of them.
  A transfer without permission reverts.
- The owner can `pause()` all transfers and minting in an emergency,
  and `unpause()` to resume.
- An NFT holder can `burn` their own NFT.

The owner is whoever deploys the contract. In the local demo that is
an Anvil test account; on Sepolia it is my own address — the deploy
script first checks that the key really belongs to that address.

## Files

- `contracts/SadiqNFT.sol` — NFT contract (OpenZeppelin ERC721 +
  URIStorage + Burnable + Pausable + Ownable)
- `test/SadiqNFT.t.sol` — 10 Foundry tests
- `script/nft-demo.js` — demo with 9 checks on Anvil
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
node script/nft-demo.js
```

It should end with **9/9 PASS**.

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
