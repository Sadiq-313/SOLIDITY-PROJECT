const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const file = path.join(__dirname, "..", "deployments", "latest.json");
  if (!fs.existsSync(file)) {
    console.error("No deployments/latest.json found. Deploy first.");
    process.exitCode = 1;
    return;
  }
  const deployment = JSON.parse(fs.readFileSync(file, "utf8"));
  const { SadiqToken, SadiqNFT, TokenToNFT } = deployment.contracts;
  console.log("Checking deployment on", deployment.network, deployment);

  const token = await hre.ethers.getContractAt("SadiqToken", SadiqToken);
  const nft = await hre.ethers.getContractAt("SadiqNFT", SadiqNFT);
  const converter = await hre.ethers.getContractAt("TokenToNFT", TokenToNFT);

  console.log("SDQ name:", await token.name(), "| symbol:", await token.symbol());
  console.log("SDQ total supply:", hre.ethers.formatEther(await token.totalSupply()));
  console.log("SGNFT name:", await nft.name(), "| symbol:", await nft.symbol());
  console.log("SGNFT total minted:", (await nft.totalMinted()).toString());
  console.log("NFT owner (should be TokenToNFT):", await nft.owner());
  console.log("Converter price per NFT:", hre.ethers.formatEther(await converter.PRICE_PER_NFT()), "SDQ");
  console.log("Converter total SDQ deposited:", hre.ethers.formatEther(await converter.totalSDQDeposited()));
  console.log("Converter total NFTs minted:", (await converter.totalNFTsMinted()).toString());

  const nftOwnerOk = (await nft.owner()).toLowerCase() === TokenToNFT.toLowerCase();
  console.log(nftOwnerOk ? "OK: NFT ownership is with TokenToNFT" : "FAIL: NFT ownership is NOT with TokenToNFT");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
