// Sadiq delegatecall demo - run it on local Anvil.
// First `anvil` in one terminal, then `node script/delegatecall-demo.js`.
//
// Shows the core idea: logic code running against proxy storage,
// with the original caller preserved as msg.sender.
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

async function main() {
  // cacheTimeout off, otherwise ethers shows stale reads
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545", undefined, {
    cacheTimeout: -1,
  });
  const owner = await provider.getSigner(0);
  const user = await provider.getSigner(1);
  const userAddr = await user.getAddress();

  const logicArt = artifact("SadiqLogic");
  const logicV2Art = artifact("SadiqLogicV2");
  const proxyArt = artifact("SadiqProxy");

  const logic = await new ethers.ContractFactory(
    logicArt.abi, logicArt.bytecode.object, owner
  ).deploy();
  await logic.waitForDeployment();

  const proxy = await new ethers.ContractFactory(
    proxyArt.abi, proxyArt.bytecode.object, owner
  ).deploy(await logic.getAddress());
  await proxy.waitForDeployment();

  console.log("Logic:", await logic.getAddress());
  console.log("Proxy:", await proxy.getAddress());
  console.log("User: ", userAddr);
  console.log("");

  // Test 1: delegatecall writes to proxy storage, not logic storage
  await (await proxy.connect(user).setNumberViaDelegatecall(42)).wait();
  check(
    "Test 1: delegatecall set proxy number to 42, logic number still 0",
    (await proxy.number()) === 42n && (await logic.number()) === 0n
  );

  // Test 2: delegated code saw the original caller
  check(
    "Test 2: proxy lastCaller is the user (msg.sender preserved)",
    (await proxy.lastCaller()) === userAddr
  );

  // Test 3: delegatecall message
  await (await proxy.connect(user).setMessageViaDelegatecall("hello proxy")).wait();
  check(
    "Test 3: proxy message set, logic message still empty",
    (await proxy.message()) === "hello proxy" && (await logic.message()) === ""
  );

  // Test 4: regular call contrast
  await (await proxy.connect(user).setNumberViaCall(7)).wait();
  check(
    "Test 4: regular call set logic number to 7, proxy number still 42",
    (await logic.number()) === 7n && (await proxy.number()) === 42n
  );
  check(
    "Test 5: logic lastCaller is the proxy (msg.sender changed)",
    (await logic.lastCaller()) === (await proxy.getAddress())
  );

  // Test 6: upgrade logic to V2, storage survives, new function works
  const logicV2 = await new ethers.ContractFactory(
    logicV2Art.abi, logicV2Art.bytecode.object, owner
  ).deploy();
  await logicV2.waitForDeployment();
  await (await proxy.setLogic(await logicV2.getAddress())).wait();

  const incrementData = new ethers.Interface(logicV2Art.abi).encodeFunctionData("increment");
  await (await proxy.connect(user).delegateToLogic(incrementData)).wait();
  check(
    "Test 6: after upgrade, increment() works and number went 42 -> 43",
    (await proxy.number()) === 43n && (await proxy.message()) === "hello proxy"
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
