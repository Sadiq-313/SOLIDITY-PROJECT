// SadiqNFT demo - local Anvil par chalao.
// Pehle ek terminal mein `anvil`, phir dusre mein `node script/nft-demo.js`
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const artifact = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "out", "SadiqNFT.sol", "SadiqNFT.json"),
    "utf8"
  )
);

let passed = 0;
let total = 0;
function check(name, ok) {
  total++;
  if (ok) passed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}

// Revert check: custom error ka naam ethers ke message mein nahi aata,
// is liye error selector (pehle 4 bytes) se match karte hain.
async function expectRevert(name, fn, errorSig) {
  try {
    await fn();
    check(name, false);
  } catch (e) {
    if (!errorSig) return check(name, true);
    const selector = ethers.id(errorSig).slice(0, 10);
    const data = e.data || (e.info && e.info.error && e.info.error.data) || "";
    check(name, String(data).startsWith(selector));
  }
}

async function main() {
  // cacheTimeout band hai warna ethers purani values dikha deta hai
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545", undefined, {
    cacheTimeout: -1,
  });

  // Anvil ke unlocked test accounts - private key ki zaroorat nahi
  const owner = await provider.getSigner(0);
  const alice = await provider.getSigner(1);
  const bob = await provider.getSigner(2);
  const spender = await provider.getSigner(3);
  const ownerAddr = await owner.getAddress();
  const aliceAddr = await alice.getAddress();
  const bobAddr = await bob.getAddress();
  const spenderAddr = await spender.getAddress();

  // Collection limit 1000 NFT
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, owner);
  const nft = await factory.deploy(1000);
  await nft.waitForDeployment();
  const nftAddr = await nft.getAddress();

  console.log("Owner:   ", ownerAddr);
  console.log("Alice:   ", aliceAddr);
  console.log("Bob:     ", bobAddr);
  console.log("SadiqNFT:", nftAddr);
  console.log("");

  // Test 1: naam, symbol, owner
  const name = await nft.name();
  const symbol = await nft.symbol();
  const contractOwner = await nft.owner();
  check(
    `Test 1: collection ${name} (${symbol}), owner deployer hai`,
    name === "Sadiq NFT" && symbol === "SNFT" && contractOwner === ownerAddr
  );

  // Test 2: owner Alice ko 2 NFT mint karta hai (#1 aur #2)
  await (await nft.mint(aliceAddr, "ipfs://sadiq-nft/1")).wait();
  await (await nft.mint(aliceAddr, "ipfs://sadiq-nft/2")).wait();
  const owner1 = await nft.ownerOf(1);
  const owner2 = await nft.ownerOf(2);
  const aliceBal = await nft.balanceOf(aliceAddr);
  const uri1 = await nft.tokenURI(1);
  check(
    "Test 2: NFT #1 aur #2 mint hue, dono Alice ke, URI sahi hai",
    owner1 === aliceAddr && owner2 === aliceAddr && aliceBal === 2n && uri1 === "ipfs://sadiq-nft/1"
  );

  // Test 3: Alice NFT #1 Bob ko transfer karti hai
  await (await nft.connect(alice).transferFrom(aliceAddr, bobAddr, 1)).wait();
  const newOwner1 = await nft.ownerOf(1);
  const stillAlice2 = await nft.ownerOf(2);
  check(
    "Test 3: NFT #1 Bob ke paas gaya, #2 ab bhi Alice ka hai",
    newOwner1 === bobAddr && stillAlice2 === aliceAddr
  );

  // Test 4: Bob Alice ka NFT #2 churane ki koshish kare to revert
  await expectRevert(
    "Test 4: bina permission transfer revert hua",
    () => nft.connect(bob).transferFrom(aliceAddr, bobAddr, 2),
    "ERC721InsufficientApproval(address,uint256)"
  );

  // Test 5: Alice spender ko approve karti hai, spender #2 Bob ko bhejta hai
  await (await nft.connect(alice).approve(spenderAddr, 2)).wait();
  await (await nft.connect(spender).transferFrom(aliceAddr, bobAddr, 2)).wait();
  const owner2After = await nft.ownerOf(2);
  check("Test 5: approve ke baad spender ne NFT #2 Bob ko bheja", owner2After === bobAddr);

  // Test 6: Alice mint kare to revert (sirf owner)
  await expectRevert(
    "Test 6: Alice ka mint revert hua - mint sirf owner ka kaam hai",
    () => nft.connect(alice).mint(aliceAddr, "ipfs://sadiq-nft/x"),
    "OwnableUnauthorizedAccount(address)"
  );

  // Test 7: pause mein transfer ruk jata hai
  await (await nft.pause()).wait();
  await expectRevert(
    "Test 7: pause mein transfer revert hua",
    () => nft.connect(bob).transferFrom(bobAddr, aliceAddr, 1),
    "EnforcedPause()"
  );

  // Test 8: unpause ke baad transfer dobara chalta hai
  await (await nft.unpause()).wait();
  await (await nft.connect(bob).transferFrom(bobAddr, aliceAddr, 1)).wait();
  const backToAlice = await nft.ownerOf(1);
  check("Test 8: unpause ke baad NFT #1 wapas Alice ke paas", backToAlice === aliceAddr);

  // Test 9: Alice apna NFT #1 burn karti hai
  await (await nft.connect(alice).burn(1)).wait();
  await expectRevert(
    "Test 9: burn ke baad NFT #1 khatam - ownerOf revert hua",
    () => nft.ownerOf(1),
    "ERC721NonexistentToken(uint256)"
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
