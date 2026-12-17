// Sadiq stablecoin engine demo - run on local Anvil (port 8550).
// Terminal 1: anvil --port 8550
// Terminal 2: node script/stable-demo.js
//
// Story: V1 engine mints fee-free. Then the SAME proxy is upgraded
// to V2, records survive, and minting now charges a $1 fee.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

function artifact(name, file) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, "..", "out", file, `${name}.json`), "utf8")
  );
}

let passed = 0;
let total = 0;
function check(name, ok) {
  total++;
  if (ok) passed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}

async function main() {
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8550", undefined, {
    cacheTimeout: -1,
  });

  const owner = await provider.getSigner(0);
  const user = await provider.getSigner(1);
  const treasury = await provider.getSigner(2);
  const ownerAddr = await owner.getAddress();
  const userAddr = await user.getAddress();
  const treasuryAddr = await treasury.getAddress();

  const deploy = async (name, file, signer, args = []) => {
    const a = artifact(name, file);
    const c = await new ethers.ContractFactory(a.abi, a.bytecode.object, signer).deploy(...args);
    await c.waitForDeployment();
    return c;
  };

  // Deploy mocks, stablecoin, V1 implementation and the UUPS proxy.
  const collateral = await deploy("MockCollateral", "MockCollateral.sol", owner);
  const feed = await deploy("MockPriceFeed", "MockPriceFeed.sol", owner, [2000_00000000n]);
  const stable = await deploy("SadiqStableCoin", "SadiqStableCoin.sol", owner);
  const implV1 = await deploy("SadiqEngineV1", "SadiqEngineV1.sol", owner);

  const engineIface = new ethers.Interface(artifact("SadiqEngineV1", "SadiqEngineV1.sol").abi);
  const initData = engineIface.encodeFunctionData("initialize", [
    await collateral.getAddress(),
    await feed.getAddress(),
    await stable.getAddress(),
    ownerAddr,
  ]);
  const proxy = await deploy("ERC1967Proxy", "ERC1967Proxy.sol", owner, [
    await implV1.getAddress(),
    initData,
  ]);
  const proxyAddr = await proxy.getAddress();
  const engineV1 = new ethers.Contract(proxyAddr, engineIface, owner);

  // The engine must own the stablecoin to mint and burn.
  await (await stable.transferOwnership(proxyAddr)).wait();

  console.log("Owner:     ", ownerAddr);
  console.log("User:      ", userAddr);
  console.log("Treasury:  ", treasuryAddr);
  console.log("Engine proxy:", proxyAddr);
  console.log("");

  const E = (n) => ethers.parseEther(String(n));

  // Test 1: user deposits 1 mWETH ($2000) and mints 500 SSUSD, no fee.
  await (await collateral.mint(userAddr, E(2))).wait();
  await (await collateral.connect(user).approve(proxyAddr, E(1))).wait();
  await (await engineV1.connect(user).depositCollateral(E(1))).wait();
  await (await engineV1.connect(user).mintStable(E(500))).wait();

  const bal1 = await stable.balanceOf(userAddr);
  const hf1 = await engineV1.getHealthFactor(userAddr);
  check(
    "Test 1: V1 mint - user has 500 SSUSD, health factor 2.0",
    bal1 === E(500) && hf1 === E(2)
  );
  check(
    "Test 2: V1 charged no fee - treasury has 0 mWETH",
    (await collateral.balanceOf(treasuryAddr)) === 0n
  );

  // Upgrade the same proxy to V2 and initialize the fee/treasury.
  const implV2 = await deploy("SadiqEngineV2", "SadiqEngineV2.sol", owner);
  const engineV2Iface = new ethers.Interface(artifact("SadiqEngineV2", "SadiqEngineV2.sol").abi);
  const initV2Data = engineV2Iface.encodeFunctionData("initializeV2", [treasuryAddr]);
  await (await engineV1.upgradeToAndCall(await implV2.getAddress(), initV2Data)).wait();
  const engineV2 = new ethers.Contract(proxyAddr, engineV2Iface, owner);

  // Test 3: records survived the upgrade, same proxy address.
  const collateralAfter = await engineV2.collateralDeposited(userAddr);
  const debtAfter = await engineV2.debtMinted(userAddr);
  check(
    "Test 3: upgrade done - collateral 1 mWETH and debt 500 SSUSD preserved",
    collateralAfter === E(1) && debtAfter === E(500)
  );
  check(
    "Test 4: V2 fee is $1 = 0.0005 mWETH at $2000/ETH",
    (await engineV2.getMintFeeCollateral()) === ethers.parseEther("0.0005")
  );

  // Test 5: mint again in V2 - treasury receives the fee.
  await (await engineV2.connect(user).mintStable(E(100))).wait();
  const treasuryBal = await collateral.balanceOf(treasuryAddr);
  const userBal = await stable.balanceOf(userAddr);
  const debtNow = await engineV2.debtMinted(userAddr);
  check(
    "Test 5: V2 mint - treasury got 0.0005 mWETH fee, user has 600 SSUSD",
    treasuryBal === ethers.parseEther("0.0005") && userBal === E(600) && debtNow === E(600)
  );

  // Test 6: over-minting still reverts in V2 (health factor).
  let reverted = false;
  try {
    await engineV2.connect(user).mintStable(E(1000));
  } catch {
    reverted = true;
  }
  check("Test 6: over-mint beyond health factor reverted in V2", reverted);

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
