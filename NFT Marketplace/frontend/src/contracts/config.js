// Contract addresses — filled in by scripts/deploy.js (it writes
// SadiqToken.json, SadiqNFT.json and TokenToNFT.json into this folder).
// Until you deploy, these stay as zero addresses and the app will
// show "Contracts not deployed yet".
export const SEPOLIA_CHAIN_ID = 11155111;

export const CONTRACTS = {
  SadiqToken: "0x0000000000000000000000000000000000000000",
  SadiqNFT: "0x0000000000000000000000000000000000000000",
  TokenToNFT: "0x0000000000000000000000000000000000000000",
};

export const PRICE_PER_NFT_SDQ = 10;
export const MAX_PER_PURCHASE = 10;

export const isDeployed = (address) =>
  address && address !== "0x0000000000000000000000000000000000000000";
