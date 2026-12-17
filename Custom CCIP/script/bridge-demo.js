// Sadiq Cross-Chain Bridge demo - both "chains" simulated on ONE Anvil.
// Run Anvil on port 8552 first:  anvil --port 8552
// Then:                          node script/bridge-demo.js
//
// Source side:      sourceToken + SourceBridge      (burn happens here)
// Destination side: destToken + DestinationBridge   (mint happens here)
// The relayer watches the TokensBridged event and completes the transfer.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

function artifact(name) {
  return JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "out", `${name}.sol`, `${name}.json`),
      "utf8"
    )
  );
}

let passed = 0;
let total = 0;
function check(name, ok) {
  total++;
  if (ok) passed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
}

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
  // cacheTimeout off, otherwise ethers shows stale balances
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8552", undefined, {
    cacheTimeout: -1,
  });

  // Anvil's unlocked test accounts - no private key needed
  const owner = await provider.getSigner(0);
  const user = await provider.getSigner(1);
  const relayer = await provider.getSigner(2);
  const receiver = await provider.getSigner(3);
  const ownerAddr = await owner.getAddress();
  const userAddr = await user.getAddress();
  const relayerAddr = await relayer.getAddress();
  const receiverAddr = await receiver.getAddress();

  const SBT = (n) => ethers.parseEther(String(n));

  // ---- Deploy "source chain" ----
  const tokenArt = artifact("BridgeToken");
  const sourceToken = await new ethers.ContractFactory(
    tokenArt.abi, tokenArt.bytecode.object, owner
  ).deploy(SBT(1_000_000));
  await sourceToken.waitForDeployment();

  const sourceArt = artifact("SourceBridge");
  const sourceBridge = await new ethers.ContractFactory(
    sourceArt.abi, sourceArt.bytecode.object, owner
  ).deploy(await sourceToken.getAddress());
  await sourceBridge.waitForDeployment();
  await (await sourceToken.setBridge(await sourceBridge.getAddress(), true)).wait();

  // ---- Deploy "destination chain" ----
  const destToken = await new ethers.ContractFactory(
    tokenArt.abi, tokenArt.bytecode.object, owner
  ).deploy(0);
  await destToken.waitForDeployment();

  const destArt = artifact("DestinationBridge");
  const destBridge = await new ethers.ContractFactory(
    destArt.abi, destArt.bytecode.object, owner
  ).deploy(await destToken.getAddress(), relayerAddr);
  await destBridge.waitForDeployment();
  await (await destToken.setBridge(await destBridge.getAddress(), true)).wait();

  console.log("Owner:            ", ownerAddr);
  console.log("User (source):    ", userAddr);
  console.log("Relayer:          ", relayerAddr);
  console.log("Receiver (dest):  ", receiverAddr);
  console.log("SourceBridge:     ", await sourceBridge.getAddress());
  console.log("DestinationBridge:", await destBridge.getAddress());
  console.log("");

  // Test 1: token identity on both sides
  const name = await sourceToken.name();
  const symbol = await sourceToken.symbol();
  check(
    `Test 1: token ${name} (${symbol}) deployed on both sides`,
    name === "Sadiq Bridge Token" && symbol === "SBT"
  );

  // Fund the user with 500 SBT on the source side
  await (await sourceToken.transfer(userAddr, SBT(500))).wait();
  const userBefore = await sourceToken.balanceOf(userAddr);
  check("Test 2: user starts with 500 SBT on source", userBefore === SBT(500));

  // Test 3: user bridges 100 SBT - burned on source, event emitted
  const bridgeTx = await sourceBridge.connect(user).bridgeTokens(SBT(100), receiverAddr);
  const receipt = await bridgeTx.wait();

  let transferId = null;
  for (const log of receipt.logs) {
    try {
      const parsed = sourceBridge.interface.parseLog(log);
      if (parsed && parsed.name === "TokensBridged") {
        transferId = parsed.args.transferId;
      }
    } catch (_) {
      // not a SourceBridge log, ignore
    }
  }
  const userAfter = await sourceToken.balanceOf(userAddr);
  const receiverBefore = await destToken.balanceOf(receiverAddr);
  check(
    "Test 3: 100 SBT burned on source (user 500 -> 400), TokensBridged event read",
    userAfter === SBT(400) && transferId !== null && receiverBefore === 0n
  );
  console.log("         transferId:", transferId);

  // Test 4: relayer completes the transfer - minted on destination
  await (
    await destBridge.connect(relayer).completeTransfer(transferId, receiverAddr, SBT(100))
  ).wait();
  const receiverAfter = await destToken.balanceOf(receiverAddr);
  const processed = await destBridge.processedTransfers(transferId);
  check(
    "Test 4: relayer completed - receiver has 100 SBT on destination",
    receiverAfter === SBT(100) && processed === true
  );

  // Test 5: supplies moved, not duplicated
  const sourceSupply = await sourceToken.totalSupply();
  const destSupply = await destToken.totalSupply();
  check(
    "Test 5: source supply 999,900 and destination supply 100 (burn = mint)",
    sourceSupply === SBT(999_900) && destSupply === SBT(100)
  );

  // Test 6: replaying the same transferId reverts
  await expectRevert(
    "Test 6: replaying the same transferId reverted",
    () => destBridge.connect(relayer).completeTransfer(transferId, receiverAddr, SBT(100)),
    "DestinationBridge__AlreadyProcessed()"
  );

  // Test 7: a non-relayer cannot complete a fresh transfer
  const bridgeTx2 = await sourceBridge.connect(user).bridgeTokens(SBT(50), receiverAddr);
  const receipt2 = await bridgeTx2.wait();
  let transferId2 = null;
  for (const log of receipt2.logs) {
    try {
      const parsed = sourceBridge.interface.parseLog(log);
      if (parsed && parsed.name === "TokensBridged") {
        transferId2 = parsed.args.transferId;
      }
    } catch (_) {}
  }
  await expectRevert(
    "Test 7: non-relayer completing a transfer reverted",
    () => destBridge.connect(user).completeTransfer(transferId2, receiverAddr, SBT(50)),
    "DestinationBridge__NotRelayer()"
  );

  // Test 8: the real relayer can still complete that second transfer
  await (
    await destBridge.connect(relayer).completeTransfer(transferId2, receiverAddr, SBT(50))
  ).wait();
  const receiverFinal = await destToken.balanceOf(receiverAddr);
  check(
    "Test 8: second transfer completed by relayer - receiver now has 150 SBT",
    receiverFinal === SBT(150)
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
