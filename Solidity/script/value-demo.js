// SadiqValueStore demo - run it on local Anvil (port 8546).
// First `anvil --port 8546` in one terminal, then
// `node script/value-demo.js` in another.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const artifact = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "out", "SadiqValueStore.sol", "SadiqValueStore.json"),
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
  // cacheTimeout off, otherwise ethers shows stale values
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8546", undefined, {
    cacheTimeout: -1,
  });

  // Anvil's unlocked test accounts - no private key needed
  const deployer = await provider.getSigner(0);
  const user = await provider.getSigner(1);
  const deployerAddr = await deployer.getAddress();
  const userAddr = await user.getAddress();

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, deployer);
  const store = await factory.deploy(10);
  await store.waitForDeployment();
  const storeAddr = await store.getAddress();

  console.log("Deployer:      ", deployerAddr);
  console.log("User:          ", userAddr);
  console.log("SadiqValueStore:", storeAddr);
  console.log("");

  // Test 1: initial value set at deployment
  const initial = await store.getValue();
  check("Test 1: initial value is 10", initial === 10n);

  // Test 2: update the value to 42 and read it back
  const tx = await store.connect(user).updateValue(42);
  const receipt = await tx.wait();
  const updated = await store.getValue();
  check("Test 2: value updated to 42", updated === 42n);

  // Test 3: the ValueUpdated event was emitted with the right data
  let eventOk = false;
  for (const log of receipt.logs) {
    try {
      const parsed = store.interface.parseLog(log);
      if (parsed && parsed.name === "ValueUpdated") {
        eventOk =
          parsed.args.user === userAddr &&
          parsed.args.previousValue === 10n &&
          parsed.args.newValue === 42n;
      }
    } catch {
      // not our event, ignore
    }
  }
  check("Test 3: ValueUpdated event emitted (user, 10 -> 42)", eventOk);

  // Test 4: update counter
  const count1 = await store.updateCount();
  check("Test 4: updateCount is 1 after one update", count1 === 1n);

  // Test 5: second update, counter and value move together
  await (await store.updateValue(100)).wait();
  const finalValue = await store.getValue();
  const count2 = await store.updateCount();
  check(
    "Test 5: second update - value 100, updateCount 2",
    finalValue === 100n && count2 === 2n
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
