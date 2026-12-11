// Sadiq Call Demo — low-level call() ke 5 self-checks (Anvil par).
//
// Chalane se pehle:
//   1. forge build            (artifacts out/ mein bante hain)
//   2. npm install ethers     (sirf pehli baar)
//   3. Alag terminal mein: anvil
//   4. node script/call-demo.js
//
// Private key ki zaroorat nahi — Anvil ke unlocked dev account
// (account 0) se deploy hota hai.

const { ethers } = require('ethers')
const receiverArtifact = require('../out/SadiqReceiver.sol/SadiqReceiver.json')
const callArtifact = require('../out/SadiqCall.sol/SadiqCall.json')

async function main() {
  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545')
  const signer = await provider.getSigner(0)
  console.log('Deployer:', await signer.getAddress())

  // Deploy dono contracts
  const receiver = await new ethers.ContractFactory(
    receiverArtifact.abi,
    receiverArtifact.bytecode.object,
    signer,
  ).deploy()
  await receiver.waitForDeployment()
  const receiverAddr = await receiver.getAddress()

  const call = await new ethers.ContractFactory(
    callArtifact.abi,
    callArtifact.bytecode.object,
    signer,
  ).deploy()
  await call.waitForDeployment()
  const callAddr = await call.getAddress()

  console.log('SadiqReceiver:', receiverAddr)
  console.log('SadiqCall:    ', callAddr)
  console.log('')

  let passed = 0
  const check = (name, ok, detail) => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
    if (ok) passed++
  }

  // Test 1: sirf ETH bhejna (empty data -> receive() chalta hai)
  await (await call.sendEth(receiverAddr, { value: ethers.parseEther('0.1') })).wait()
  const bal1 = await provider.getBalance(receiverAddr)
  check('Test 1: sendEth 0.1 ETH', bal1 === ethers.parseEther('0.1'),
    `Receiver balance ${ethers.formatEther(bal1)} ETH`)

  // Test 2: call() se setNumber(42)
  await (await call.callSetNumber(receiverAddr, 42)).wait()
  const num = await receiver.number()
  check('Test 2: callSetNumber(42)', num === 42n, `number = ${num}`)

  // Test 3: call() se setMessage("Hello")
  await (await call.callSetMessage(receiverAddr, 'Hello')).wait()
  const msg = await receiver.message()
  check('Test 3: callSetMessage("Hello")', msg === 'Hello', `message = "${msg}"`)

  // Test 4: ETH + deposit() ek saath — lastSender SadiqCall hona chahiye
  await (await call.callDeposit(receiverAddr, { value: ethers.parseEther('0.05') })).wait()
  const total = await receiver.totalReceived()
  const lastSender = await receiver.lastSender()
  check('Test 5: callGetNumber()', got === 42n, `returned ${got}`)

  console.log('')
  console.log(`${passed}/5 tests PASS`)
  if (passed !== 5) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})