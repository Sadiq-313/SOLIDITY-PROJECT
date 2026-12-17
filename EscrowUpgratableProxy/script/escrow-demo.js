// Sadiq Escrow demo - run it on local Anvil.
// First `anvil` in one terminal, then `node script/escrow-demo.js`.
//
// Full deal flow, a dispute resolved by the arbitrator, then a UUPS
// upgrade to V2 with an open deal surviving it.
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
  const buyer = await provider.getSigner(1);
  const seller = await provider.getSigner(2);
  const arbitrator = await provider.getSigner(3);
  const ownerAddr = await owner.getAddress();
  const sellerAddr = await seller.getAddress();
  const arbitratorAddr = await arbitrator.getAddress();
  const E = (n) => ethers.parseEther(String(n));

  const v1Art = artifact("SadiqEscrowV1.sol/SadiqEscrowV1.json");
  const v2Art = artifact("SadiqEscrowV2.sol/SadiqEscrowV2.json");
  const proxyArt = artifact("ERC1967Proxy.sol/ERC1967Proxy.json");

  const implV1 = await new ethers.ContractFactory(v1Art.abi, v1Art.bytecode.object, owner).deploy();
  await implV1.waitForDeployment();
  const initData = new ethers.Interface(v1Art.abi).encodeFunctionData("initialize", [ownerAddr]);
  const proxy = await new ethers.ContractFactory(proxyArt.abi, proxyArt.bytecode.object, owner)
    .deploy(await implV1.getAddress(), initData);
  await proxy.waitForDeployment();
  const proxyAddr = await proxy.getAddress();
  const escrow = new ethers.Contract(proxyAddr, v1Art.abi, owner);

  console.log("Escrow proxy:", proxyAddr);
  console.log("");

  // Deal 0: create, deposit 1 ETH, accept, release to seller
  await (await escrow.connect(buyer).createDeal(sellerAddr, arbitratorAddr, E(1))).wait();
  await (await escrow.connect(buyer).deposit(0, { value: E(1) })).wait();
  check(
    "Test 1: deal created and funded, contract holds 1 ETH",
    (await provider.getBalance(proxyAddr)) === E(1)
  );

  await (await escrow.connect(seller).acceptDeal(0)).wait();
  const sellerBefore = await provider.getBalance(sellerAddr);
  await (await escrow.connect(buyer).releaseFunds(0)).wait();
  check(
    "Test 2: buyer released, seller received 1 ETH",
    (await provider.getBalance(sellerAddr)) === sellerBefore + E(1)
  );

  // Deal 1: dispute, arbitrator refunds the buyer
  await (await escrow.connect(buyer).createDeal(sellerAddr, arbitratorAddr, E(2))).wait();
  await (await escrow.connect(buyer).deposit(1, { value: E(2) })).wait();
  await (await escrow.connect(seller).acceptDeal(1)).wait();
  await (await escrow.connect(buyer).raiseDispute(1)).wait();
  const buyerBefore = await provider.getBalance(await buyer.getAddress());
  await (await escrow.connect(arbitrator).resolveDispute(1, false)).wait();
  check(
    "Test 3: dispute resolved by arbitrator, buyer refunded 2 ETH",
    (await provider.getBalance(await buyer.getAddress())) === buyerBefore + E(2)
  );

  // Deal 2: left open across the upgrade
  await (await escrow.connect(buyer).createDeal(sellerAddr, arbitratorAddr, E(3))).wait();
  await (await escrow.connect(buyer).deposit(2, { value: E(3) })).wait();
  await (await escrow.connect(seller).acceptDeal(2)).wait();

  const implV2 = await new ethers.ContractFactory(v2Art.abi, v2Art.bytecode.object, owner).deploy();
  await implV2.waitForDeployment();
  await (await escrow.upgradeToAndCall(await implV2.getAddress(), "0x")).wait();
  const escrowV2 = new ethers.Contract(proxyAddr, v2Art.abi, owner);

  check(
    "Test 4: upgraded to V2, same proxy, version 2",
    (await escrowV2.version()) === 2n
  );
  const deal2 = await escrowV2.getDeal(2);
  check(
    "Test 5: open deal survived upgrade (3 ETH, still active)",
    deal2.amount === E(3) && (await escrowV2.isDealActive(2)) === true &&
      (await provider.getBalance(proxyAddr)) === E(3)
  );
  check(
    "Test 6: activeDealCount is 1 (deals 0 and 1 finished)",
    (await escrowV2.activeDealCount()) === 1n
  );

  // Finish deal 2 after the upgrade
  const sellerBefore2 = await provider.getBalance(sellerAddr);
  await (await escrowV2.connect(buyer).releaseFunds(2)).wait();
  check(
    "Test 7: deal completed after upgrade, seller received 3 ETH",
    (await provider.getBalance(sellerAddr)) === sellerBefore2 + E(3) &&
      (await escrowV2.isDealActive(2)) === false
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
