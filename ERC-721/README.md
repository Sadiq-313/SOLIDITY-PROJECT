# SadiqNFT (SNFT) — ERC-721 NFT

Bilkul naya project, scratch se banaya gaya. Kisi purane project ka code
use nahi hua.

## Ye kya hai

ERC-721 NFT collection hai. ERC-20 mein har token ek jaisa hota hai,
lekin NFT mein har token **unique** hota hai — har ek ka apna tokenId
(#1, #2, #3...) aur apna metadata URI (image/details ka link).

- Sirf **owner** mint kar sakta hai, har NFT ko URI ke saath.
- Collection ki fixed limit hai (deploy par tay hoti hai, demo mein
  1000) — limit poori ho jaye to mazeed mint revert ho jata hai.
- `ownerOf(tokenId)` batata hai NFT ka malik kaun hai.
- Malik `transferFrom` se NFT bhej sakta hai; `approve` se kisi ek NFT
  ki, aur `setApprovalForAll` se saare NFT ki permission di ja sakti hai.
  Bina permission transfer revert ho jata hai.
- Owner emergency mein `pause()` se saari transfers aur mint rok sakta
  hai, `unpause()` se dobara chalu.
- NFT ka malik apna NFT `burn` kar sakta hai.

Owner wohi hoga jo deploy karega. Local demo mein Anvil ka test account
owner banta hai; Sepolia par tumhara apna address owner hoga —
deploy script pehle check kar leta hai ke key tumhari hi hai.

## Files

- `contracts/SadiqNFT.sol` — NFT contract (OpenZeppelin ERC721 +
  URIStorage + Burnable + Pausable + Ownable)
- `test/SadiqNFT.t.sol` — 10 Foundry tests
- `script/nft-demo.js` — Anvil par 9 checks wala demo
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
node script/nft-demo.js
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
