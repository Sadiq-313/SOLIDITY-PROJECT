// SadiqCCIPSender demo - run it on local Anvil (port 8551).
// First `anvil --port 8551` in one terminal, then `node script/ccip-demo.js`.
//
// A mock CCIP router simulates cross-chain delivery locally, so the
// full flow (quote fee -> approve -> send -> message ID -> receiver
// credited) is testable without real Chainlink CCIP.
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

// Example destination chain selector for local testing only.
// Real CCIP chain selectors come from the Chainlink CCIP documentation.
const DEST_SELECTOR = 16281711391670634445n;

async function main() {
  // cacheTimeout off, otherwise ethers shows stale balances
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8551", undefined, {
    cacheTimeout: -1,
  });

  // Anvil's unlocked test accounts - no private key needed
  const owner = await provider.getSigner(0);
  const user = await provider.getSigner(1);
  const receiver = await provider.getSigner(2);
  const ownerAddr = await owner.getAddress();
  const userAddr = await user.getAddress();
  const receiverAddr = await receiver.getAddress();

  const E = (n) => ethers.parseEther(String(n));

  // Deploy mock LINK, mock bridged token, mock router, sender.
  const link = await new ethers.ContractFactory(
    artifact("MockERC20").abi, artifact("MockERC20").bytecode.object, owner
  ).deploy("Chainlink Token", "LINK", 18);
  await link.waitForDeployment();

  const token = await new ethers.ContractFactory(
    artifact("MockERC20").abi, artifact("MockERC20").bytecode.object, owner
  ).deploy("Sadiq Bridge Token", "SBT", 18);
  await token.waitForDeployment();

  const router = await new ethers.ContractFactory(
    artifact("MockCCIPRouter").abi, artifact("MockCCIPRouter").bytecode.object, owner
  ).deploy();
  await router.waitForDeployment();

  const sender = await new ethers.ContractFactory(
    artifact("SadiqCCIPSender").abi, artifact("SadiqCCIPSender").bytecode.object, owner
  ).deploy(await router.getAddress(), await link.getAddress());
  await sender.waitForDeployment();

  console.log("Owner:          ", ownerAddr);
  console.log("User:           ", userAddr);
  console.log("Receiver:       ", receiverAddr);
  console.log("Mock LINK:      ", await link.getAddress());
  console.log("Mock token:     ", await token.getAddress());
  console.log("Mock router:    ", await router.getAddress());
  console.log("SadiqCCIPSender:", await sender.getAddress());
  console.log("");

  // Test 1: owner allowlists the destination chain
  await (await sender.allowlistDestinationChain(DEST_SELECTOR, true)).wait();
  const allowed = await sender.allowlistedDestinations(DEST_SELECTOR);
  check("Test 1: destination chain allowlisted by owner", allowed === true);

  // Fund the user with tokens + LINK, approve the sender for both.
  await (await token.mint(userAddr, E(1000))).wait();
  await (await link.mint(userAddr, E(10))).wait();
  await (await token.connect(user).approve(await sender.getAddress(), E(1000))).wait();
  await (await link.connect(user).approve(await sender.getAddress(), E(10))).wait();

  // Test 2: quote the LINK fee
  const fee = await sender.quoteFee(DEST_SELECTOR, receiverAddr, await token.getAddress(), E(100));
  check(
    `Test 2: quoteFee = ${ethers.formatEther(fee)} LINK`,
    fee === ethers.parseEther("0.01")
  );

  // Test 3: send 100 tokens cross-chain (simulated by the mock router)
  const tx = await sender
    .connect(user)
    .sendTokens(DEST_SELECTOR, receiverAddr, await token.getAddress(), E(100));
  const receipt = await tx.wait();
  let messageId = null;
  for (const log of receipt.logs) {
    try {
      const parsed = sender.interface.parseLog(log);
      if (parsed && parsed.name === "TokensSent") messageId = parsed.args.messageId;
    } catch {}
  }
  check(
    "Test 3: sendTokens emitted TokensSent with a message ID",
    messageId !== null && messageId !== ethers.ZeroHash
  );
  console.log("       messageId:", messageId);

  // Test 4: receiver credited on the simulated destination
  const credited = await router.receivedBalances(receiverAddr, await token.getAddress());
  const delivered = await router.deliveredMessages(messageId);
  check(
    "Test 4: receiver credited 100 SBT on simulated destination",
    credited === E(100) && delivered === true
  );

  // Test 5: balances after the send (tokens + LINK fee pulled)
  const userTokenBal = await token.balanceOf(userAddr);
  const userLinkBal = await link.balanceOf(userAddr);
  const routerLinkBal = await link.balanceOf(await router.getAddress());
  check(
    "Test 5: user paid 100 SBT + 0.01 LINK fee, router holds the fee",
    userTokenBal === E(900) &&
      userLinkBal === E(10) - ethers.parseEther("0.01") &&
      routerLinkBal === ethers.parseEther("0.01")
  );

  // Test 6: non-allowlisted destination reverts
  await expectRevert(
    "Test 6: sending to a non-allowlisted chain reverted",
    () => sender.connect(user).sendTokens(12345n, receiverAddr, token.getAddress(), E(1)),
    "SadiqCCIPSender__DestinationNotAllowlisted(uint64)"
  );

  // Test 7: zero amount reverts
  await expectRevert(
    "Test 7: sending zero amount reverted",
    () => sender.connect(user).sendTokens(DEST_SELECTOR, receiverAddr, token.getAddress(), 0),
    "SadiqCCIPSender__ZeroAmount()"
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
