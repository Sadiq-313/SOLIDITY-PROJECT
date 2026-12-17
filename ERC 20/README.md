# SadiqCoin (SDC) — ERC-20 Token

Bilkul naya project, scratch se banaya gaya. Kisi purane project ka code
use nahi hua.

## Ye kya hai

ERC-20 fungible token hai — har token ek jaisa, jaise currency ke note.
Naam **Sadiq Coin**, symbol **SDC**, 18 decimals.

- Deploy par owner ko **1,000,000 SDC** initial supply milti hai.
- Owner mazeed mint kar sakta hai, lekin total supply kabhi
  **10,000,000 SDC** (cap) se zyada nahi ho sakti.
- Har holder apne token **burn** (khatam) kar sakta hai.
- `transfer`, `approve`, `transferFrom` standard ERC-20 wale hain:
  token bhejo, kisi ko limited permission do, wo permission ke andar
  tumhare naam par bhej sakta hai. Permission se zyada kharch revert
  ho jata hai.

Owner wohi hoga jo deploy karega. Local demo mein Anvil ka test account
owner banta hai; Sepolia par tumhara apna address owner hoga —
deploy script pehle check kar leta hai ke key tumhari hi hai.

## Files

- `contracts/SadiqCoin.sol` — token contract (OpenZeppelin ERC20 +
  ERC20Burnable + Ownable)
- `test/SadiqCoin.t.sol` — 8 Foundry tests
- `script/token-demo.js` — Anvil par 9 checks wala demo
- `script/deploy-sepolia.js` — Sepolia deploy (owner-guard ke saath)
- `foundry.toml`, `remappings.txt`, `package.json`, `.env.example`

## Local check (apne PC par)

Pehli dafa dependencies install karo (lib/ GitHub par nahi jata):

```
forge install OpenZeppelin/openzeppelin-contracts@v5.4.0 --no-commit --no-git
forge install foundry-rs/forge-std --no-commit --no-git
npm install
```

Phir:

```
forge build
forge test
```

Ek terminal mein Anvil chalao aur chalta rehne do:

```
anvil
```

Dusre terminal mein demo:

```
node script/token-demo.js
```

Akhir mein **9/9 PASS** aana chahiye.

## Sepolia deploy

1. `.env.example` ki copy `.env` banao, `SEPOLIA_RPC_URL` aur apni
   `PRIVATE_KEY` bharo. Key kisi ko mat bhejna, `.env` push mat karna.
2. Wallet mein Sepolia ETH hona chahiye (faucet se milta hai).
3. Chalao:

```
node --env-file=.env script/deploy-sepolia.js
```

Script pehle check karega ke deployer tumhara address
`0x9795594b3a7fe56745c1653bDf94D643E3a4C29` hi hai — galat key hui to
deploy se pehle ruk jayega. Deploy ke baad contract address aur
Etherscan link print hoga.
