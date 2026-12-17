// SadiqValueStore Sepolia deploy - you run this yourself, with your own key.
// Run it with: node --env-file=.env script/deploy-sepolia.js
// .env must contain SEPOLIA_RPC_URL and PRIVATE_KEY (see .env.example).
// Never share your private key, and never push .env to GitHub.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

// You will be the deployer - the script first checks that the key really
// belongs to your address, otherwise it stops before deploying.
const EXPECTED_OWNER = "0x9795594b3a7fe56745c1653bDf94D643E3a4C29";
const SEPOLIA_CHAIN_ID = 11155111n;
const INITIAL_VALUE = 10;

async function main() {
  const rpcUrl = process.env.SEPOLIA_RPC_URL;
  const privateKey = process.env.PRIVATE_KEY;
  if (!rpcUrl || !privateKey) {
    console.error("Stopped: .env must contain both SEPOLIA_RPC_URL and PRIVATE_KEY.");
    console.error("First copy .env.example to .env and fill in your values.");
    process.exit(1);
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const network = await provider.getNetwork();
  if (network.chainId !== SEPOLIA_CHAIN_ID) {
    console.error(`Stopped: this is not Sepolia (chainId ${network.chainId}).`);
    console.error("Check SEPOLIA_RPC_URL.");
    process.exit(1);
  }

  const wallet = new ethers.Wallet(privateKey, provider);
  if (wallet.address.toLowerCase() !== EXPECTED_OWNER.toLowerCase()) {
    console.error(`Stopped: the key belongs to ${wallet.address},`);
    console.error(`but the deployer must be your address ${EXPECTED_OWNER}.`);
    console.error("Put the correct account's private key in .env.");
    process.exit(1);
  }

  const balance = await provider.getBalance(wallet.address);
  console.log("Deployer:       ", wallet.address);
  console.log("Sepolia balance:", ethers.formatEther(balance), "ETH");
  if (balance === 0n) {
    console.error("Stopped: balance is 0, get Sepolia ETH from a faucet first.");
    process.exit(1);
  }

  const artifact = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "out", "SadiqValueStore.sol", "SadiqValueStore.json"),
      "utf8"
    )
  );

  console.log("Deploying...");
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, wallet);
  const store = await factory.deploy(INITIAL_VALUE);
  await store.waitForDeployment();
  const address = await store.getAddress();

  console.log("");
  console.log("SadiqValueStore deployed!");
  console.log("Contract address:", address);
  console.log("Initial value:   ", (await store.getValue()).toString());
  console.log("Etherscan:       ", `https://sepolia.etherscan.io/address/${address}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
