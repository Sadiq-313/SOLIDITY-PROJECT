// SadiqCounter UUPS demo - run it on local Anvil.
// First `anvil` in one terminal, then `node script/uups-demo.js`.
//
// Deploys V1 behind an ERC1967 proxy, uses it, upgrades the same
// proxy to V2, and shows the stored count survives.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

function artifact(relPath) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "out", relPath), "utf8"));
}

let passed = 0;
let total = 0;
function check(name, ok) {
  total++;
  if (ok) passed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}

async function main() {
  // cacheTimeout off, otherwise ethers shows stale reads
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545", undefined, {
    cacheTimeout: -1,
  });
  const owner = await provider.getSigner(0);
  const user = await provider.getSigner(1);
  const ownerAddr = await owner.getAddress();

  const v1Art = artifact("SadiqCounterV1.sol/SadiqCounterV1.json");
  const v2Art = artifact("SadiqCounterV2.sol/SadiqCounterV2.json");
  const proxyArt = artifact("ERC1967Proxy.sol/ERC1967Proxy.json");

  // Deploy V1 implementation, then the proxy pointing at it,
  // initialized with owner and start count 10.
  const implV1 = await new ethers.ContractFactory(
    v1Art.abi, v1Art.bytecode.object, owner
  ).deploy();
  await implV1.waitForDeployment();

  const initData = new ethers.Interface(v1Art.abi).encodeFunctionData("initialize", [
    ownerAddr,
    10,
  ]);
  const proxy = await new ethers.ContractFactory(
    proxyArt.abi, proxyArt.bytecode.object, owner
  ).deploy(await implV1.getAddress(), initData);
  await proxy.waitForDeployment();
  const proxyAddr = await proxy.getAddress();

  const counterV1 = new ethers.Contract(proxyAddr, v1Art.abi, owner);

  console.log("Proxy:        ", proxyAddr);
  console.log("Implementation:", await implV1.getAddress());
  console.log("");

  // Test 1: V1 initialized through the proxy
  check(
    "Test 1: V1 live - count 10, version 1",
    (await counterV1.count()) === 10n && (await counterV1.version()) === 1n
  );

  // Test 2: anyone can increment, count lives in the proxy
  await (await counterV1.connect(user).increment()).wait();
  check("Test 2: user incremented, count 11", (await counterV1.count()) === 11n);

  // Upgrade: deploy V2 and point the same proxy at it,
  // running initializeV2(5) in the same transaction.
  const implV2 = await new ethers.ContractFactory(
    v2Art.abi, v2Art.bytecode.object, owner
  ).deploy();
  await implV2.waitForDeployment();

  const initV2Data = new ethers.Interface(v2Art.abi).encodeFunctionData("initializeV2", [5]);
  await (await counterV1.upgradeToAndCall(await implV2.getAddress(), initV2Data)).wait();

  const counterV2 = new ethers.Contract(proxyAddr, v2Art.abi, owner);

  // Test 3: same address, data preserved, version 2
  check(
    "Test 3: upgraded - same proxy, count still 11, version 2, step 5",
    (await counterV2.count()) === 11n &&
      (await counterV2.version()) === 2n &&
      (await counterV2.step()) === 5n
  );

  // Test 4: V2 increment adds the step
  await (await counterV2.connect(user).increment()).wait();
  check("Test 4: V2 increment added step, count 16", (await counterV2.count()) === 16n);

  // Test 5: new V2 functions
  await (await counterV2.connect(user).decrement()).wait();
  await (await counterV2.connect(user).incrementBy(40)).wait();
  check(
    "Test 5: decrement + incrementBy work, count 51",
    (await counterV2.count()) === 51n
  );

  // Test 6: non-owner cannot upgrade
  let reverted = false;
  try {
    await counterV2.connect(user).upgradeToAndCall(await implV1.getAddress(), "0x");
  } catch (e) {
    reverted = true;
  }
  check("Test 6: non-owner upgrade reverted", reverted);

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
