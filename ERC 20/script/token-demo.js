// SadiqCoin demo - local Anvil par chalao.
// Pehle ek terminal mein `anvil`, phir dusre mein `node script/token-demo.js`
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const artifact = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "out", "SadiqCoin.sol", "SadiqCoin.json"),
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
  // cacheTimeout band hai warna ethers purani balance dikha deta hai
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

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, owner);
  const token = await factory.deploy();
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();

  console.log("Owner:     ", ownerAddr);
  console.log("Alice:     ", aliceAddr);
  console.log("Bob:       ", bobAddr);
  console.log("SadiqCoin: ", tokenAddr);
  console.log("");

  const E = (n) => ethers.parseEther(String(n));

  // Test 1: naam, symbol, owner
  const name = await token.name();
  const symbol = await token.symbol();
  const contractOwner = await token.owner();
  check(
    `Test 1: token ${name} (${symbol}), owner deployer hai`,
    name === "Sadiq Coin" && symbol === "SDC" && contractOwner === ownerAddr
  );

  // Test 2: initial supply owner ke paas
  const supply = await token.totalSupply();
  const ownerBal = await token.balanceOf(ownerAddr);
  check(
    "Test 2: initial supply 1,000,000 SDC owner ke paas hai",
    supply === E(1_000_000) && ownerBal === E(1_000_000)
  );

  // Test 3: owner Alice ko 100 bhejta hai, Alice Bob ko 25
  await (await token.transfer(aliceAddr, E(100))).wait();
  await (await token.connect(alice).transfer(bobAddr, E(25))).wait();
  const aliceBal = await token.balanceOf(aliceAddr);
  const bobBal = await token.balanceOf(bobAddr);
  check(
    "Test 3: transfer - Alice ke paas 75, Bob ke paas 25 SDC",
    aliceBal === E(75) && bobBal === E(25)
  );

  // Test 4: approve + transferFrom (permission ke andar)
  await (await token.connect(alice).approve(spenderAddr, E(10))).wait();
  await (await token.connect(spender).transferFrom(aliceAddr, bobAddr, E(7))).wait();
  const allowanceLeft = await token.allowance(aliceAddr, spenderAddr);
  const bobBal2 = await token.balanceOf(bobAddr);
  check(
    "Test 4: approve 10, spender ne 7 bheje, allowance 3 bacha",
    allowanceLeft === E(3) && bobBal2 === E(32)
  );

  // Test 5: allowance se zyada kharch revert
  await expectRevert(
    "Test 5: allowance (3) se zyada 6 bhejna revert hua",
    () => token.connect(spender).transferFrom(aliceAddr, bobAddr, E(6)),
    "ERC20InsufficientAllowance(address,uint256,uint256)"
  );

  // Test 6: Alice mint kare to revert (sirf owner)
  await expectRevert(
    "Test 6: Alice ka mint revert hua - mint sirf owner ka kaam hai",
    () => token.connect(alice).mint(aliceAddr, E(1)),
    "OwnableUnauthorizedAccount(address)"
  );

  // Test 7: owner mint karta hai, supply barhti hai
  await (await token.mint(aliceAddr, E(500))).wait();
  const supply2 = await token.totalSupply();
  const aliceBal2 = await token.balanceOf(aliceAddr);
  check(
    "Test 7: owner ne 500 mint kiye - supply 1,000,500, Alice ke paas 568",
    supply2 === E(1_000_500) && aliceBal2 === E(568)
  );

  // Test 8: Alice apne 68 token burn karti hai
  await (await token.connect(alice).burn(E(68))).wait();
  const supply3 = await token.totalSupply();
  const aliceBal3 = await token.balanceOf(aliceAddr);
  check(
    "Test 8: burn 68 - Alice ke paas 500, supply 1,000,432",
    aliceBal3 === E(500) && supply3 === E(1_000_432)
  );

  // Test 9: cap se zyada mint revert
  await expectRevert(
    "Test 9: cap (10,000,000) se zyada mint revert hua",
    () => token.mint(ownerAddr, E(9_000_000)),
    "SadiqCoin__CapExceeded()"
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
