// Sadiq Wrapped Ether demo - run it on local Anvil (port 8549).
// First `anvil --port 8549` in one terminal, then `node script/weth-demo.js`.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const artifact = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "out", "SadiqWrappedEther.sol", "SadiqWrappedEther.json"),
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

async function main() {
  // cacheTimeout off, otherwise ethers shows stale balances
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8549", undefined, {
    cacheTimeout: -1,
  });

  // Anvil's unlocked test accounts - no private key needed
  const alice = await provider.getSigner(0);
  const bob = await provider.getSigner(1);
  const aliceAddr = await alice.getAddress();
  const bobAddr = await bob.getAddress();

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, alice);
  const weth = await factory.deploy();
  await weth.waitForDeployment();
  const wethAddr = await weth.getAddress();

  console.log("Alice:            ", aliceAddr);
  console.log("Bob:              ", bobAddr);
  console.log("SadiqWrappedEther:", wethAddr);
  console.log("");

  const E = (n) => ethers.parseEther(String(n));

  // Test 1: name, symbol, decimals
  const name = await weth.name();
  const symbol = await weth.symbol();
  const decimals = await weth.decimals();
  check(
    `Test 1: token ${name} (${symbol}), ${decimals} decimals`,
    name === "Sadiq Wrapped Ether" && symbol === "SWETH" && decimals === 18n
  );

  // Test 2: deposit 1 ETH, get 1 SWETH
  await (await weth.deposit({ value: E(1) })).wait();
  const bal1 = await weth.balanceOf(aliceAddr);
  check("Test 2: deposit 1 ETH - Alice has 1 SWETH", bal1 === E(1));

  // Test 3: plain ETH send wraps automatically via receive()
  await (await alice.sendTransaction({ to: wethAddr, value: E(0.5) })).wait();
  const bal2 = await weth.balanceOf(aliceAddr);
  check("Test 3: plain 0.5 ETH send wrapped - Alice has 1.5 SWETH", bal2 === E(1.5));

  // Test 4: transfer 0.3 SWETH to Bob like any ERC-20
  await (await weth.transfer(bobAddr, E(0.3))).wait();
  const aliceBal = await weth.balanceOf(aliceAddr);
  const bobBal = await weth.balanceOf(bobAddr);
  check(
    "Test 4: transfer 0.3 SWETH - Alice 1.2, Bob 0.3",
    aliceBal === E(1.2) && bobBal === E(0.3)
  );

  // Test 5: withdraw 0.2 SWETH, ETH comes back
  const ethBefore = await provider.getBalance(aliceAddr);
  const tx = await weth.withdraw(E(0.2));
  const receipt = await tx.wait();
  const gasCost = receipt.gasUsed * receipt.gasPrice;
  const ethAfter = await provider.getBalance(aliceAddr);
  const aliceBal2 = await weth.balanceOf(aliceAddr);
  check(
    "Test 5: withdraw 0.2 - Alice has 1.0 SWETH and got 0.2 ETH back (minus gas)",
    aliceBal2 === E(1) && ethAfter === ethBefore + E(0.2) - gasCost
  );

  // Test 6: depositTo wraps for another account
  await (await weth.depositTo(bobAddr, { value: E(0.4) })).wait();
  const bobBal2 = await weth.balanceOf(bobAddr);
  check("Test 6: depositTo Bob 0.4 ETH - Bob has 0.7 SWETH", bobBal2 === E(0.7));

  // Test 7: total supply always equals the contract's ETH balance
  const supply = await weth.totalSupply();
  const contractEth = await provider.getBalance(wethAddr);
  check(
    `Test 7: supply (${ethers.formatEther(supply)} SWETH) equals contract ETH (${ethers.formatEther(contractEth)} ETH)`,
    supply === contractEth && supply === E(1.7)
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
