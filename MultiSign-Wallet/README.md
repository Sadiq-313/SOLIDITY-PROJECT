# 2-of-3 MultiSig Wallet DApp (EIP-712)

A secure **2-of-3 Multi-Signature Wallet** built with Solidity, Foundry, React, Vite and Ethers.js.
A transaction only executes when **2 different authorized owners** have given it an
**EIP-712 signature**. Signatures are **verified on-chain** — the frontend's count
is never trusted.

> **Deployed on Ethereum Sepolia:**
> [`0xa66B4b9aacB62c347b85e6C1dD1c4dE7637e0E0F`](https://sepolia.etherscan.io/address/0xa66B4b9aacB62c347b85e6C1dD1c4dE7637e0E0F)
>
> **Verified locally:** 17/17 Foundry tests pass, the frontend production build passes,
> and the deploy script was run and verified against a local Anvil chain.

## How it works (in plain words)

1. **Propose:** An owner proposes a transaction — recipient + ETH amount.
   Every proposal gets a new **nonce** (0, 1, 2…).
2. **Sign (EIP-712):** The owner signs with MetaMask using `signTypedData()`. The signature
   binds the recipient, amount, nonce, chainId and contract address — so it cannot be
   reused for another transaction, chain or contract.
3. **Second owner signs:** The same transaction, the same nonce — from the second
   owner's own MetaMask.
4. **Execute:** Any owner submits both signatures to the contract. The contract checks
   on-chain: are both signatures valid? Are they from two different owners? Has this
   transaction already executed? If everything checks out, it sends the ETH.

The third owner may optionally sign too (2 or 3 signatures are accepted), but it is
not required.

## Owners

| Owner | Address |
| --- | --- |
| Owner 1 | `0x061693d4b9A36f7b24D82a0D3DA667b419A8D9D5` |
| Owner 2 | `0xfeAAD0E2C64117D8eF89b3f20Da5b02266CBCd3f` |
| Owner 3 | `0x9795594b3a7fe56745c1653bDf94D643E3a4C29` |

Owners are fixed at deploy time and cannot be changed afterwards — a different
owner set means a fresh deployment. The deploy script reads the owners from
environment variables (`OWNER_1`, `OWNER_2`, `OWNER_3`); `OWNER_3` is required,
so a placeholder address can never become an owner by mistake.

## Folder structure

```
contracts/MultiSigWallet.sol   # Smart contract (Solidity ^0.8.20, OZ EIP712 + ECDSA)
test/MultiSigWallet.t.sol      # Foundry tests (17 tests)
script/Deploy.s.sol            # Deploy script (owners from env vars)
frontend/                      # React + Vite + Tailwind + Ethers.js v6
  src/pages/                   # Dashboard, CreateTransaction, Transactions,
                               # TransactionDetails, Owners
  src/hooks/                   # useWallet.js, useMultiSig.js
  src/utils/                   # eip712.js, contract.js
  src/abi/MultiSigWallet.json  # Contract ABI (from forge build)
foundry.toml
remappings.txt
.env.example
```

## Contract — what's inside

- `proposeTransaction(recipient, amount)` — owners only; assigns the next nonce.
- `executeTransaction(tx, signatures)` — 2 or 3 signatures; verified on-chain.
- `getTransactionDigest(tx)` — the EIP-712 digest (for frontend checks).
- `getOwners()`, `getProposal(nonce)`, `nonce`, `executed` — read functions.
- `receive()` — deposit ETH into the wallet.
- Events: `TransactionCreated`, `TransactionExecuted`, `Deposit`.

**It rejects:** 0 signatures, 1 signature, an invalid signature, a duplicate
signature, an unauthorized signer, replay (the same transaction again), double
execution, insufficient balance, a wrong nonce, and a proposal mismatch.

**Security:** OpenZeppelin EIP712 + ECDSA, `ReentrancyGuard`, checks-effects-interactions
(set `executed = true` first, then send the ETH), a unique nonce per transaction, and
the chainId and contract address bound into every signature. No private key is
hardcoded anywhere.

## Installation

### 1. Install Foundry (if you don't have it)

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### 2. Install dependencies

```bash
forge install OpenZeppelin/openzeppelin-contracts@v5.4.0 --no-commit --no-git
forge install foundry-rs/forge-std --no-commit --no-git
```

> `--no-git` is used because plain `forge install` requires git submodules.
> OpenZeppelin is pinned to **v5.4.0** — the latest version needs Solidity ^0.8.31,
> while this project uses solc 0.8.28.

### 3. Build + tests

```bash
forge build
forge test
```

Expected: **17 passed, 0 failed.**

## Deploy to Sepolia

Create a `.env` file in the project root:

```bash
# .env
OWNER_3=0x...                 # third owner's real address — required
SEPOLIA_RPC_URL=https://...
PRIVATE_KEY=0x...             # deployer's key — never commit this to GitHub
```

```bash
source .env
forge script script/Deploy.s.sol \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY \
  --broadcast
```

Note the contract address after deployment. The wallet needs Sepolia ETH before
it can execute anything (proposing and executing cost gas; signing is free).

## Run the frontend

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```bash
VITE_CONTRACT_ADDRESS=0xa66B4b9aacB62c347b85e6C1dD1c4dE7637e0E0F
VITE_OWNER_1=0x061693d4b9A36f7b24D82a0D3DA667b419A8D9D5
VITE_OWNER_2=0xfeAAD0E2C64117D8eF89b3f20Da5b02266CBCd3f
VITE_OWNER_3=0x9795594b3a7fe56745c1653bDf94D643E3a4C29
```

```bash
npm run dev
```

Open `http://localhost:5173`, connect MetaMask (Sepolia network), and use it.
Production build check: `npm run build`. Restart the dev server and hard-refresh
(Ctrl+Shift+R) after changing `.env` — Vite only reads it at startup, and it never
reads `.env.example`.

**Note:** If `VITE_CONTRACT_ADDRESS` is not set, the app says clearly that the
contract is not deployed — it never shows fake data. Signatures are saved in the
browser's localStorage (per transaction nonce), so a second owner can sign later
from the same browser; verification is always done by the contract. There is no
notification system — owners have to open the app to see new proposals.

## Pages

- **Dashboard** — wallet balance, connected address, 3 owners / 2 required,
  pending + executed transactions.
- **Create Transaction** — recipient + ETH amount, propose it.
- **Transactions** — ID, recipient, amount, approvals (x/2), status.
- **Transaction Details** — transaction info, each owner's signing status,
  Sign Transaction + Execute Transaction buttons, approval progress
  (0/2 Waiting, 1/2 One approval, 2/2 Ready to execute).
- **Owners** — the 3 owners, the connected owner highlighted, authorized status.

## Tests (Foundry)

`test/MultiSigWallet.t.sol` — with real EIP-712 signatures (`vm.sign`):

- Deployment with 3 owners; propose assigns a nonce; propose is owners-only.
- Valid execution: Owner 1+2, Owner 1+3, Owner 2+3, and all 3 signatures.
- Rejected: 0 signatures, 1 signature, invalid signature, duplicate signature,
  unauthorized signer, replay attack, double execution, insufficient balance,
  unproposed nonce, proposal mismatch.

## License

MIT
