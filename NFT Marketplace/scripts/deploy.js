const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  // 1. SDQ token
  const Token = await hre.ethers.getContractFactory("SadiqToken");
  const token = await Token.deploy();
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log("SadiqToken (SDQ) deployed to:", tokenAddress);

  // 2. Genesis NFT
  const NFT = await hre.ethers.getContractFactory("SadiqNFT");
  const nft = await NFT.deploy();
  await nft.waitForDeployment();
  const nftAddress = await nft.getAddress();
  console.log("SadiqNFT (SGNFT) deployed to:", nftAddress);

  // 3. Token -> NFT converter
  const Converter = await hre.ethers.getContractFactory("TokenToNFT");
  const converter = await Converter.deploy(tokenAddress, nftAddress);
  await converter.waitForDeployment();
  const converterAddress = await converter.getAddress();
  console.log("TokenToNFT deployed to:", converterAddress);

  // 4. Only the converter may mint, so hand NFT ownership to it.
  const transferTx = await nft.transferOwnership(converterAddress);
  await transferTx.wait();
  console.log("NFT ownership transferred to TokenToNFT");

  const deployment = {
    network: hre.network.name,
    chainId: (await hre.ethers.provider.getNetwork()).chainId.toString(),
    deployer: deployer.address,
    contracts: {
      SadiqToken: tokenAddress,
      SadiqNFT: nftAddress,
      TokenToNFT: converterAddress,
    },
    deployedAt: new Date().toISOString(),
  };

  // 5. Save addresses for the frontend and for later verification.
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  fs.writeFileSync(
    path.join(deploymentsDir, "latest.json"),
    JSON.stringify(deployment, null, 2)
  );
  console.log("Saved deployments/latest.json");

  // 6. Copy ABIs + addresses into the frontend.
  const frontendContractsDir = path.join(
    __dirname, "..", "frontend", "src", "contracts"
  );
  fs.mkdirSync(frontendContractsDir, { recursive: true });
  for (const [name, artifactName] of [
    ["SadiqToken", "SadiqToken"],
    ["SadiqNFT", "SadiqNFT"],
    ["TokenToNFT", "TokenToNFT"],
  ]) {
    const artifact = await hre.artifacts.readArtifact(artifactName);
    fs.writeFileSync(
      path.join(frontendContractsDir, `${name}.json`),
      JSON.stringify({ address: deployment.contracts[name], abi: artifact.abi }, null, 2)
    );
  }
  console.log("Copied ABIs + addresses to frontend/src/contracts/");

  // 7. Update the frontend's config.js so the app points at these contracts.
  const configPath = path.join(frontendContractsDir, "config.js");
  const configContent = `// Contract addresses — updated by scripts/deploy.js on every deploy.
// Until you deploy, these stay as zero addresses and the app will
// show "Contracts not deployed yet".
export const SEPOLIA_CHAIN_ID = 11155111;

export const CONTRACTS = {
  SadiqToken: "${tokenAddress}",
  SadiqNFT: "${nftAddress}",
  TokenToNFT: "${converterAddress}",
};

export const PRICE_PER_NFT_SDQ = 10;
export const MAX_PER_PURCHASE = 10;

export const isDeployed = (address) =>
  address && address !== "0x0000000000000000000000000000000000000000";
`;
  fs.writeFileSync(configPath, configContent);
  console.log("Updated frontend/src/contracts/config.js");

  console.log("Done. Deployer holds 500,000 SDQ — send some to test wallets.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
