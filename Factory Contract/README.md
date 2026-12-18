# SadiqFactory — Launch a Token + NFT + Shop in One Transaction

A factory contract that launches a complete project in a single call:
an ERC-20 token, an ERC-721 NFT collection, and a shop that sells the
NFTs for the token. No manual wiring — the factory connects everything.

## How it works

Anyone calls:

```solidity
createProject(tokenName, tokenSymbol, nftName, nftSymbol, nftPrice)
```

and the factory does all of this in one transaction:

1. Deploys the **token** with 1,000,000 supply minted to the factory.
2. Deploys the **NFT collection**.
3. Deploys the **shop** (owned by the creator) with the NFT price set.
4. Hands **NFT ownership to the shop**, so only the shop can mint.
5. Funds the shop with **100,000 tokens** of stock, sends the
   remaining **900,000** to the creator, and hands token ownership
   to the creator.
6. Records the project under the creator and emits `ProjectCreated`.

After that, buyers can:

- `buyTokens()` — buy project tokens from the shop's stock with ETH
  at a fixed rate: **1 ETH = 1000 tokens**.
- `buyNFT(uri)` — approve the shop for the NFT price, then buy: the
  shop takes the tokens and mints the NFT straight to the buyer.

The creator (shop owner) can `withdrawETH()` and `withdrawTokens()`
to collect the sales. `getProjects(creator)` lists everything an
address has launched; one creator can launch many projects.

## Files

- `contracts/SadiqFactory.sol` — the factory: `createProject`,
  `getProjects`, `getProjectCount`, `projectCount`
- `contracts/FactoryToken.sol` — ERC-20 (OpenZeppelin ERC20 + Ownable)
- `contracts/FactoryNFT.sol` — ERC-721 (ERC721 + URIStorage + Ownable)
- `contracts/FactoryShop.sol` — sells NFTs for tokens, tokens for ETH
- `test/SadiqFactory.t.sol` — 8 Foundry tests
- `script/factory-demo.js` — demo with 6 checks on Anvil (port 8547)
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
anvil --port 8547
```

Run the demo in another terminal:

```
node script/factory-demo.js
```

It should end with **6/6 PASS**: project launched, shop stocked, buyer
buys 1,000 tokens for 1 ETH, approval enforced, NFT #1 minted to the
buyer for 50 tokens.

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
stops before deploying. After deployment it prints the factory
address and an Etherscan link. From then on, anyone can call
`createProject()` on the factory to launch their own token + NFT +
shop.
