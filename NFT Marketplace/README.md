# SADIQ — Turn Tokens Into Your Own Digital Ownership

A token-to-NFT platform on **Ethereum Sepolia Testnet**, built from scratch as a learning project.

**The rule is simple: `10 SDQ = 1 NFT`**

Connect MetaMask, approve SDQ (an ERC-20 token), and the converter contract mints a unique Sadiq Genesis NFT (ERC-721) straight into your wallet. Up to 10 NFTs per purchase.

## Project structure

```
sadiq-nft-marketplace/
├── contracts/
│   ├── SadiqToken.sol     # ERC-20 (SDQ) — 500,000 supply
│   ├── SadiqNFT.sol       # ERC-721 (SGNFT) — Genesis NFTs
│   └── TokenToNFT.sol     # Converter: 10 SDQ = 1 NFT
├── scripts/
│   ├── deploy.js
│   └── verify-deployment.js
├── test/
│   ├── SadiqToken.test.js
│   ├── SadiqNFT.test.js
│   └── TokenToNFT.test.js
├── frontend/              # React + Vite app
├── hardhat.config.js
├── package.json
└── README.md
```

## Prerequisites

- Node.js 18+ and npm
- MetaMask browser extension
- Sepolia test ETH from a faucet (e.g. sepoliafaucet.com)

## 1. Install dependencies

```bash
cd sadiq-nft-marketplace
npm install
```

## 2. Compile contracts

```bash
npx hardhat compile
```

You should see SadiqToken, SadiqNFT and TokenToNFT compile successfully.

## 3. Run tests

```bash
npx hardhat test
```

Tests cover the token supply/transfers/approvals, NFT minting and the owner-only mint rule, and the full purchase flow — including reverts on quantity 0, quantity above 10, missing approval and insufficient balance.

## 4. Deploy locally (Hardhat network)

```bash
npx hardhat run scripts/deploy.js --network hardhat
```

This deploys all three contracts, transfers NFT ownership to TokenToNFT, saves addresses to `deployments/latest.json`, copies ABIs + addresses into `frontend/src/contracts/`, and updates `frontend/src/contracts/config.js` with the deployed addresses.

## 5. Deploy to Sepolia (real testnet)

**Never hardcode a private key, and never commit one.**

1. Create a fresh MetaMask account just for testing and fund it with Sepolia ETH from a faucet.
2. Set the key only in the current terminal session (do not save it in a file):

   Windows CMD:
   ```cmd
   set PRIVATE_KEY=your_private_key_here_without_0x
   npx hardhat run scripts/deploy.js --network sepolia
   ```

   macOS / Linux:
   ```bash
   export PRIVATE_KEY=your_private_key_here_without_0x
   npx hardhat run scripts/deploy.js --network sepolia
   ```

3. Verify the deployment:
   ```bash
   npx hardhat run scripts/verify-deployment.js --network sepolia
   ```

## 6. Frontend setup

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## 7. Using the app

1. Install MetaMask and add the Sepolia network (Chain ID `11155111`) if needed.
2. Get Sepolia ETH from a faucet.
3. Get SDQ: after deployment the deployer holds all 500,000 SDQ. Transfer some to your wallet, for example in the Hardhat console:
   ```js
   const token = await ethers.getContractAt("SadiqToken", "0xYourTokenAddress");
   await token.transfer("0xYourWalletAddress", ethers.parseEther("100"));
   ```
4. Open the app → **Connect Wallet**.
5. Go to **Mint** → choose a quantity (1–10) → **Approve & Purchase**.
6. View your NFTs under **Collection**.
7. Check balances and platform stats on **Dashboard**.

## 8. How the three contracts work together

1. **SadiqToken** — standard ERC-20. Users hold SDQ.
2. **SadiqNFT** — ERC-721. Only the owner can mint. After deployment, ownership belongs to TokenToNFT.
3. **TokenToNFT** — users call `purchase(quantity)`. It pulls `quantity * 10 SDQ` with `safeTransferFrom`, mints one NFT per unit with `safeMint`, and emits a `Purchase` event — all in one atomic transaction, protected by `ReentrancyGuard`.

## 9. Common errors

| Error | Fix |
| --- | --- |
| MetaMask not detected | Install the MetaMask extension |
| Wrong network | Click "Switch to Sepolia" in the app |
| Insufficient funds | Get Sepolia ETH from a faucet |
| Insufficient SDQ | Ask the deployer to send you SDQ |
| Contracts are zero address | Deploy first and check `frontend/src/contracts/config.js` |
| Approval failed | Transaction rejected in MetaMask, or wrong amount |
| Transaction reverted | Check allowance, SDQ balance and network |
| Tests fail | Run `npx hardhat clean && npx hardhat compile && npx hardhat test` |

## 10. Security notes

- Contracts use OpenZeppelin (ERC-20, ERC-721, Ownable, ReentrancyGuard, SafeERC20).
- NFT minting is restricted to the owner (TokenToNFT after the ownership transfer).
- No private keys are stored in the frontend or the repository.
- This is a **testnet** project. Do not use it on mainnet without a professional audit.

## Scripts reference

```
npm run compile          # Compile contracts
npm run test             # Run all tests
npm run deploy:local     # Deploy to Hardhat network
npm run deploy:sepolia   # Deploy to Sepolia (needs PRIVATE_KEY for the session)
npm run verify:deployment
npm run clean
```

## License

MIT
