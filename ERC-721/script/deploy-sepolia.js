// SadiqNFT Sepolia deploy - tum khud chalao ge, apni key se.
// Chalane ka tareeqa: node --env-file=.env script/deploy-sepolia.js
// .env mein SEPOLIA_RPC_URL aur PRIVATE_KEY hona chahiye (.env.example dekho).
// Private key kisi ko mat bhejna, aur .env kabhi GitHub par push mat karna.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

// Owner tum hi bano ge - script pehle check karta hai ke key
// tumhare address ki hi hai, warna deploy se pehle ruk jata hai.
const EXPECTED_OWNER = "0x9795594b3a7fe56745c1653bDf94D643E3a4C29";
const SEPOLIA_CHAIN_ID = 11155111n;
const MAX_SUPPLY = 1000; // collection mein zyada se zyada 1000 NFT

async function main() {
  const rpcUrl = process.env.SEPOLIA_RPC_URL;
  const privateKey = process.env.PRIVATE_KEY;
  if (!rpcUrl || !privateKey) {
    console.error("Ruk gaya: .env mein SEPOLIA_RPC_URL aur PRIVATE_KEY dono chahiye.");
    console.error("Pehle .env.example ki copy .env banao aur values bharo.");
    process.exit(1);
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const network = await provider.getNetwork();
  if (network.chainId !== SEPOLIA_CHAIN_ID) {
    console.error(`Ruk gaya: ye Sepolia nahi hai (chainId ${network.chainId}).`);
    console.error("SEPOLIA_RPC_URL check karo.");
    process.exit(1);
  }

  const wallet = new ethers.Wallet(privateKey, provider);
  if (wallet.address.toLowerCase() !== EXPECTED_OWNER.toLowerCase()) {
    console.error(`Ruk gaya: key ka address ${wallet.address} hai,`);
    console.error(`lekin owner tumhara address ${EXPECTED_OWNER} hona chahiye.`);
    console.error("Sahi account ki private key .env mein dalo.");
    process.exit(1);
  }

  const balance = await provider.getBalance(wallet.address);
  console.log("Deployer (owner):", wallet.address);
  console.log("Sepolia balance: ", ethers.formatEther(balance), "ETH");
  if (balance === 0n) {
    console.error("Ruk gaya: balance 0 hai, pehle faucet se Sepolia ETH lo.");
    process.exit(1);
  }

  const artifact = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "out", "SadiqNFT.sol", "SadiqNFT.json"),
      "utf8"
    )
  );

  console.log("Deploy ho raha hai...");
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, wallet);
  const nft = await factory.deploy(MAX_SUPPLY);
  await nft.waitForDeployment();
  const address = await nft.getAddress();

  console.log("");
  console.log("SadiqNFT deploy ho gaya!");
  console.log("Contract address:", address);
  console.log("Owner:           ", await nft.owner());
  console.log("Collection limit:", (await nft.MAX_SUPPLY()).toString(), "NFT");
  console.log("Etherscan:       ", `https://sepolia.etherscan.io/address/${address}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
