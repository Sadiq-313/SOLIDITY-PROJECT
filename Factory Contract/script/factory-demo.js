// SadiqFactory demo - run it on local Anvil (port 8547).
// First `anvil --port 8547` in one terminal,
// then `node script/factory-demo.js` in another.
//
// One createProject call launches a token, an NFT collection and a
// shop. Then a buyer buys tokens with ETH, approves the shop, and
// buys an NFT with the tokens.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

function artifact(name) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "out", `${name}.sol`, `${name}.json`), "utf8")
  );
}

let passed = 0;
let total = 0;
function check(name, ok) {
  total++;
  if (ok) passed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}

async function expectRevert(name, fn) {
  try {
    await fn();
    check(name, false);
  } catch {
    check(name, true);
  }
}

async function main() {
  // cacheTimeout off, otherwise ethers shows stale balances
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8547", undefined, {
    cacheTimeout: -1,
  });

  // Anvil's unlocked test accounts - no private key needed
  const deployer = await provider.getSigner(0);
  const creator = await provider.getSigner(1);
  const buyer = await provider.getSigner(2);
  const creatorAddr = await creator.getAddress();
  const buyerAddr = await buyer.getAddress();

  const E = (n) => ethers.parseEther(String(n));

  // Deploy the factory
  const factoryArtifact = artifact("SadiqFactory");
  const factory = await new ethers.ContractFactory(
    factoryArtifact.abi,
    factoryArtifact.bytecode.object,
    deployer
  ).deploy();
  await factory.waitForDeployment();
  const factoryAddr = await factory.getAddress();
  console.log("SadiqFactory:", factoryAddr);
  console.log("Creator:     ", creatorAddr);
  console.log("Buyer:       ", buyerAddr);
  console.log("");

  // Creator launches a complete project in one transaction.
  // NFT price: 50 tokens.
  const tx = await factory
    .connect(creator)
    .createProject("Creator Coin", "CCOIN", "Creator NFT", "CNFT", E(50));
  await tx.wait();

  const projects = await factory.getProjects(creatorAddr);
  const { token: tokenAddr, nft: nftAddr, shop: shopAddr } = projects[0];
  console.log("Token:", tokenAddr);
  console.log("NFT:  ", nftAddr);
  console.log("Shop: ", shopAddr);
  console.log("");

  const token = new ethers.Contract(tokenAddr, artifact("FactoryToken").abi, provider);
  const nft = new ethers.Contract(nftAddr, artifact("FactoryNFT").abi, provider);
  const shop = new ethers.Contract(shopAddr, artifact("FactoryShop").abi, provider);

  // Test 1: project recorded with real addresses
  check(
    "Test 1: project created and recorded (token + NFT + shop)",
    tokenAddr !== ethers.ZeroAddress &&
      nftAddr !== ethers.ZeroAddress &&
      shopAddr !== ethers.ZeroAddress &&
      (await factory.projectCount()) === 1n
  );

  // Test 2: wiring - shop stock, creator balance, NFT owned by shop
  const shopStock = await token.balanceOf(shopAddr);
  const creatorBal = await token.balanceOf(creatorAddr);
  const nftOwner = await nft.owner();
  check(
    "Test 2: shop stock 100,000, creator 900,000, NFT owner is the shop",
    shopStock === E(100_000) && creatorBal === E(900_000) && nftOwner === shopAddr
  );

  // Test 3: buyer buys tokens with ETH (1 ETH = 1000 tokens)
  await (await shop.connect(buyer).buyTokens({ value: E(1) })).wait();
  const buyerBal = await token.balanceOf(buyerAddr);
  check("Test 3: buyer bought 1,000 tokens for 1 ETH", buyerBal === E(1000));

  // Test 4: buying an NFT without approval reverts
  await expectRevert("Test 4: buyNFT without approval reverted", () =>
    shop.connect(buyer).buyNFT("ipfs://creator-nft/1")
  );

  // Test 5: buyer approves and buys NFT #1 for 50 tokens
  await (await token.connect(buyer).approve(shopAddr, E(50))).wait();
  await (await shop.connect(buyer).buyNFT("ipfs://creator-nft/1")).wait();
  const nft1Owner = await nft.ownerOf(1);
  const buyerBalAfter = await token.balanceOf(buyerAddr);
  check(
    "Test 5: NFT #1 minted to buyer, buyer paid 50 tokens (950 left)",
    nft1Owner === buyerAddr && buyerBalAfter === E(950)
  );

  // Test 6: shop balances after both sales
  const shopBalAfter = await token.balanceOf(shopAddr);
  const shopEth = await provider.getBalance(shopAddr);
  check(
    "Test 6: shop holds 99,050 tokens and 1 ETH",
    shopBalAfter === E(99_050) && shopEth === E(1)
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
