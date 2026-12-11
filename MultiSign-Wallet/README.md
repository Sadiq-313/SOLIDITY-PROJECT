# 2-of-3 MultiSig Wallet DApp (EIP-712)

A secure **2-of-3 Multi-Signature Wallet** built with Solidity, Foundry, React, Vite and Ethers.js.
Koi bhi transaction tabhi execute hoti hai jab **2 alag authorized owners** ne us par
**EIP-712 signature** di ho. Signatures **on-chain verify** hoti hain — frontend ke count
par kabhi bharosa nahi kiya jata.

> **Verified yahan (local):** 17/17 Foundry tests pass, frontend production build pass,
> aur deploy script local Anvil chain par run karke verify kiya gaya (contract
> `0x5FbDB2315678afecb367f032d93F642f64180aa3`, chain 31337). Sepolia deploy abhi
> baaki hai — neeche dekho.

## Kaise kaam karta hai (aasan zabaan mein)

1. **Propose:** Koi owner transaction propose karta hai — recipient + ETH amount.
   Har proposal ko naya **nonce** milta hai (0, 1, 2…).
2. **Sign (EIP-712):** Owner MetaMask se `signTypedData()` karta hai. Signature mein
   recipient, amount, nonce, chainId aur contract address bandhe hote hain — is liye
   signature kisi aur transaction, chain ya contract par use nahi ho sakti.
3. **Doosra owner sign karta hai:** Wahi transaction, wahi nonce — doosre owner ki
   apni MetaMask se.
4. **Execute:** Koi bhi owner dono signatures contract ko bhejta hai. Contract
   on-chain check karta hai: dono signatures valid hain? Dono alag owners ki hain?
   Transaction pehle execute to nahi hui? Sab theek ho to ETH bhej deta hai.

Teesra owner optionally sign kar sakta hai (2 ya 3 signatures qabool hain), lekin
zaroori nahi.

## Owners (configurable)

| Owner | Address |
| --- | --- |
| Owner 1 | `0x061693d4b9A36f7b24D82a0D3DA667b419A8D9D5` |
| Owner 2 | `0xfeAAD0E2C64117D8eF89b3f20Da5b02266CBCd3f` |
| Owner 3 | **PLACEHOLDER — deploy se pehle asal address set karna zaroori hai** |

Owner 1 aur 2 ke addresses prompt mein diye gaye hain aur waise hi use kiye gaye hain
(on-chain EOA check is dafa nahi ho saka). Owner 3 deploy script mein
`OWNER_3` environment variable se aata hai — bina is ke deploy nahi hoga, taake
ghalti se koi ghalat/placeholder address owner na ban jaye.

## Folder structure

```
contracts/MultiSigWallet.sol   # Smart contract (Solidity ^0.8.20, OZ EIP712 + ECDSA)
test/MultiSigWallet.t.sol      # Foundry tests (17 tests)
script/Deploy.s.sol            # Deploy script (owners env vars se)
frontend/                      # React + Vite + Tailwind + Ethers.js v6
  src/pages/                   # Dashboard, CreateTransaction, Transactions,
                               # TransactionDetails, Owners
  src/hooks/                   # useWallet.js, useMultiSig.js
  src/utils/                   # eip712.js, contract.js
  src/abi/MultiSigWallet.json  # Contract ABI (forge build se)
foundry.toml
remappings.txt
.env.example
```

## Contract — kya kya hai

- `proposeTransaction(recipient, amount)` — sirf owner; naya nonce deta hai.
- `executeTransaction(tx, signatures)` — 2 ya 3 signatures; on-chain verify.
- `getTransactionDigest(tx)` — EIP-712 digest (frontend check ke liye).
- `getOwners()`, `getProposal(nonce)`, `nonce`, `executed` — read functions.
- `receive()` — wallet mein ETH jama karo.
- Events: `TransactionCreated`, `TransactionExecuted`, `Deposit`.

**Reject karta hai:** 0 signatures, 1 signature, invalid signature, duplicate
signature, unauthorized signer, replay (dobara wahi transaction), double execution,
insufficient balance, ghalat nonce, proposal se mismatch.

**Security:** OpenZeppelin EIP712 + ECDSA, `ReentrancyGuard`, checks-effects-interactions
(pehle `executed = true`, phir ETH bhejo), har transaction ka unique nonce, chainId
aur contract address signature mein bandhe hue. Koi private key kahin hardcode nahi hai.

## Installation

### 1. Foundry install karo (agar nahi hai)

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### 2. Dependencies install karo

```bash
forge install OpenZeppelin/openzeppelin-contracts@v5.4.0 --no-commit --no-git
forge install foundry-rs/forge-std --no-commit --no-git
```

> `--no-git` is liye kyunki plain `forge install` git submodule mangta hai.
> OpenZeppelin **v5.4.0** pin kiya hai — latest version ko Solidity ^0.8.31 chahiye,
> jabke project solc 0.8.28 use karta hai.

### 3. Build + tests

```bash
forge build
forge test
```

Expected: **17 passed, 0 failed.**

## Sepolia par deploy karo

```bash
cp .env.example .env
# .env mein ye likho:
#   OWNER_3=0x...            (teesre owner ka asal address — zaroori)
#   SEPOLIA_RPC_URL=https://...
#   PRIVATE_KEY=0x...         (deployer ki key — kabhi GitHub par mat dalo)
```

```bash
source .env
forge script script/Deploy.s.sol \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY \
  --broadcast
```

Deploy ke baad contract address note karo aur wallet mein Sepolia ETH hona chahiye
(propose aur execute par gas lagti hai; sign karna free hai — gas nahi lagti).

## Frontend chalao

```bash
cd frontend
npm install
cp .env.example .env
# .env mein likho:
#   VITE_CONTRACT_ADDRESS=0x...   (deploy ke baad wala address)
#   VITE_OWNER_3=0x...            (teesre owner ka address)
npm run dev
```

Browser mein `http://localhost:5173` kholo, MetaMask connect karo (Sepolia network),
aur use karo. Production build check: `npm run build`.

**Note:** Agar `VITE_CONTRACT_ADDRESS` set nahi hai to app saaf bata deta hai ke
contract deploy nahi hua — koi fake data nahi dikhata. Signatures browser ke
localStorage mein save hoti hain (har transaction ke nonce ke hisab se), taake
doosra owner baad mein aakar sign kar sake. Verify hamesha contract karta hai.

## Pages

- **Dashboard** — wallet balance, connected address, owners 3 / required 2,
  pending + executed transactions.
- **Create Transaction** — recipient + ETH amount, propose karo.
- **Transactions** — ID, recipient, amount, approvals (x/2), status.
- **Transaction Details** — transaction info, har owner ki signing status,
  Sign Transaction + Execute Transaction buttons, approval progress
  (0/2 Waiting, 1/2 One approval, 2/2 Ready to execute).
- **Owners** — 3 owners, connected owner highlight, authorized status.

## Tests (Foundry)

`test/MultiSigWallet.t.sol` — asal EIP-712 signatures ke saath (`vm.sign`):

- Deployment with 3 owners; propose nonce assign; propose sirf owner.
- Valid execution: Owner 1+2, Owner 1+3, Owner 2+3, aur 3 signatures bhi.
- Reject: 0 signatures, 1 signature, invalid signature, duplicate signature,
  unauthorized signer, replay attack, double execution, insufficient balance,
  unproposed nonce, proposal mismatch.

## License

MIT
