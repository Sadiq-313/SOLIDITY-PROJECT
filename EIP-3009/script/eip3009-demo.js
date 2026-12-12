// SadiqDollar EIP-3009 demo - run it on local Anvil.
// First `anvil` in one terminal, then `node script/eip3009-demo.js` in another.
//
// The holder signs a transfer authorization off-chain (no gas).
// A relayer submits it on-chain and pays the gas.
const { ethers } = require("ethers");
const fs = require("fs");
const path = require("path");

const artifact = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, "..", "out", "SadiqDollar.sol", "SadiqDollar.json"),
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

// Revert check: custom error names do not appear in ethers' message,
// so match on the error selector (first 4 bytes).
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

const TRANSFER_TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};
const RECEIVE_TYPES = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};
const CANCEL_TYPES = {
  CancelAuthorization: [
    { name: "authorizer", type: "address" },
    { name: "nonce", type: "bytes32" },
  ],
};

async function main() {
  // cacheTimeout off, otherwise ethers shows stale balances
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545", undefined, {
    cacheTimeout: -1,
  });
  const network = await provider.getNetwork();

  // Anvil's unlocked test accounts - no private key needed
  const owner = await provider.getSigner(0);
  const holder = await provider.getSigner(1);
  const relayer = await provider.getSigner(2);
  const recipient = await provider.getSigner(3);
  const ownerAddr = await owner.getAddress();
  const holderAddr = await holder.getAddress();
  const relayerAddr = await relayer.getAddress();
  const recipientAddr = await recipient.getAddress();

  const SDLR = (n) => ethers.parseUnits(String(n), 6);

  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, owner);
  const token = await factory.deploy(SDLR(1_000_000));
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();

  console.log("Owner:      ", ownerAddr);
  console.log("Holder:     ", holderAddr);
  console.log("Relayer:    ", relayerAddr);
  console.log("Recipient:  ", recipientAddr);
  console.log("SadiqDollar:", tokenAddr);
  console.log("");

  const domain = {
    name: "Sadiq Dollar",
    version: "1",
    chainId: network.chainId,
    verifyingContract: tokenAddr,
  };

  // Test 1: name, symbol, decimals
  const name = await token.name();
  const symbol = await token.symbol();
  const decimals = await token.decimals();
  check(
    `Test 1: token ${name} (${symbol}), ${decimals} decimals`,
    name === "Sadiq Dollar" && symbol === "SDLR" && decimals === 6n
  );

  // Test 2: owner funds the holder with 100 SDLR
  await (await token.transfer(holderAddr, SDLR(100))).wait();
  const holderBal = await token.balanceOf(holderAddr);
  check("Test 2: holder has 100 SDLR", holderBal === SDLR(100));

  const now = (await provider.getBlock("latest")).timestamp;

  // Holder signs an authorization for 10 SDLR - off-chain, no gas.
  const nonce1 = ethers.hexlify(ethers.randomBytes(32));
  const auth1 = {
    from: holderAddr,
    to: recipientAddr,
    value: SDLR(10),
    validAfter: 0,
    validBefore: now + 3600,
    nonce: nonce1,
  };
  const sig1 = ethers.Signature.from(
    await holder.signTypedData(domain, TRANSFER_TYPES, auth1)
  );

  const holderEthBefore = await provider.getBalance(holderAddr);

  // Test 3: relayer submits the authorization
  await (
    await token
      .connect(relayer)
      .transferWithAuthorization(
        auth1.from, auth1.to, auth1.value, auth1.validAfter, auth1.validBefore,
        auth1.nonce, sig1.v, sig1.r, sig1.s
      )
  ).wait();
  const recipientBal = await token.balanceOf(recipientAddr);
  const nonceUsed = await token.authorizationState(holderAddr, nonce1);
  check(
    "Test 3: relayer submitted - recipient got 10 SDLR, nonce marked used",
    recipientBal === SDLR(10) && nonceUsed === true
  );

  // Test 4: holder paid zero gas
  const holderEthAfter = await provider.getBalance(holderAddr);
  check("Test 4: holder paid zero gas (ETH balance unchanged)", holderEthAfter === holderEthBefore);

  // Test 5: replaying the same authorization reverts
  await expectRevert(
    "Test 5: replaying the same authorization reverted",
    () =>
      token
        .connect(relayer)
        .transferWithAuthorization(
          auth1.from, auth1.to, auth1.value, auth1.validAfter, auth1.validBefore,
          auth1.nonce, sig1.v, sig1.r, sig1.s
        ),
    "SadiqDollar__AuthorizationAlreadyUsed()"
  );

  // Test 6: expired authorization reverts
  const authExpired = {
    from: holderAddr,
    to: recipientAddr,
    value: SDLR(10),
    validAfter: 0,
    validBefore: now - 10,
    nonce: ethers.hexlify(ethers.randomBytes(32)),
  };
  const sigExpired = ethers.Signature.from(
    await holder.signTypedData(domain, TRANSFER_TYPES, authExpired)
  );
  await expectRevert(
    "Test 6: expired authorization reverted",
    () =>
      token
        .connect(relayer)
        .transferWithAuthorization(
          authExpired.from, authExpired.to, authExpired.value, authExpired.validAfter,
          authExpired.validBefore, authExpired.nonce, sigExpired.v, sigExpired.r, sigExpired.s
        ),
    "SadiqDollar__AuthorizationExpired()"
  );

  // Test 7: changing the signed amount reverts
  const auth2 = {
    from: holderAddr,
    to: recipientAddr,
    value: SDLR(10),
    validAfter: 0,
    validBefore: now + 3600,
    nonce: ethers.hexlify(ethers.randomBytes(32)),
  };
  const sig2 = ethers.Signature.from(
    await holder.signTypedData(domain, TRANSFER_TYPES, auth2)
  );
  await expectRevert(
    "Test 7: relayer changing 10 to 11 SDLR reverted (invalid signature)",
    () =>
      token
        .connect(relayer)
        .transferWithAuthorization(
          auth2.from, auth2.to, SDLR(11), auth2.validAfter, auth2.validBefore,
          auth2.nonce, sig2.v, sig2.r, sig2.s
        ),
    "SadiqDollar__InvalidSignature()"
  );

  // Test 8: holder cancels auth2, then it can no longer be used
  const cancelSig = ethers.Signature.from(
    await holder.signTypedData(domain, CANCEL_TYPES, {
      authorizer: holderAddr,
      nonce: auth2.nonce,
    })
  );
  await (
    await token
      .connect(relayer)
      .cancelAuthorization(holderAddr, auth2.nonce, cancelSig.v, cancelSig.r, cancelSig.s)
  ).wait();
  await expectRevert(
    "Test 8: canceled authorization can no longer be used",
    () =>
      token
        .connect(relayer)
        .transferWithAuthorization(
          auth2.from, auth2.to, auth2.value, auth2.validAfter, auth2.validBefore,
          auth2.nonce, sig2.v, sig2.r, sig2.s
        ),
    "SadiqDollar__AuthorizationAlreadyUsed()"
  );

  // Test 9: receiveWithAuthorization submitted by the payee
  const auth3 = {
    from: holderAddr,
    to: recipientAddr,
    value: SDLR(5),
    validAfter: 0,
    validBefore: now + 3600,
    nonce: ethers.hexlify(ethers.randomBytes(32)),
  };
  const sig3 = ethers.Signature.from(
    await holder.signTypedData(domain, RECEIVE_TYPES, auth3)
  );
  await (
    await token
      .connect(recipient)
      .receiveWithAuthorization(
        auth3.from, auth3.to, auth3.value, auth3.validAfter, auth3.validBefore,
        auth3.nonce, sig3.v, sig3.r, sig3.s
      )
  ).wait();
  const recipientBal2 = await token.balanceOf(recipientAddr);
  check(
    "Test 9: receiveWithAuthorization by payee - recipient now has 15 SDLR",
    recipientBal2 === SDLR(15)
  );

  console.log("");
  console.log(`${passed}/${total} PASS`);
  if (passed !== total) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
