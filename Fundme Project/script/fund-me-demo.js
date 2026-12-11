// Sadiq FundMe Demo — crowdfunding flow ke 7 self-checks (Anvil par).
//
// Chalane se pehle:
//   1. forge build        (artifacts out/ mein bante hain)
//   2. npm install        (sirf pehli baar — ethers aata hai)
//   3. Alag terminal mein: anvil
//   4. node script/fund-me-demo.js
//
// Private key ki zaroorat nahi — Anvil ke unlocked dev accounts
// use hote hain (0 = owner, 1 aur 2 = funders).
// Mock price feed mein ETH = $2000 rakha hai, is liye minimum
// fund = $5 = 0.0025 ETH.

const { ethers } = require('ethers')
const fundMeArtifact = require('../out/SadiqFundMe.sol/SadiqFundMe.json')
const mockArtifact = require('../out/MockV3Aggregator.sol/MockV3Aggregator.json')

async function main() {
  // cacheTimeout band hai — warna ethers purana balance cache se
  // de sakta hai aur test ghalat FAIL dikhayega.
  const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545', undefined, {
    cacheTimeout: -1,
  })
  const owner = await provider.getSigner(0)
  const funder1 = await provider.getSigner(1)
  const funder2 = await provider.getSigner(2)
  const ownerAddr = await owner.getAddress()
  const funder1Addr = await funder1.getAddress()
  console.log('Owner:  ', ownerAddr)
  console.log('Funder1:', funder1Addr)

  // Mock price feed: 8 decimals, ETH = $2000 (2000 * 10^8)
  const mock = await new ethers.ContractFactory(
    mockArtifact.abi,
    mockArtifact.bytecode.object,
    owner,
  ).deploy(8, 2000_00000000n)
  await mock.waitForDeployment()

  // FundMe deploy — price feed constructor mein gaya
  const fundMe = await new ethers.ContractFactory(
    fundMeArtifact.abi,
    fundMeArtifact.bytecode.object,
    owner,
  ).deploy(await mock.getAddress())
  await fundMe.waitForDeployment()
  const fundMeAddr = await fundMe.getAddress()
  console.log('MockFeed:', await mock.getAddress())
  console.log('SadiqFundMe:', fundMeAddr)
  console.log('')

  let passed = 0
  const check = (name, ok, detail) => {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`)
    if (ok) passed++
  }
  // Revert check — custom error ka naam message mein nahi aata,
  // sirf us ka selector (data) aata hai, is liye dono check karte hain.
  const expectRevert = async (promise, part) => {
    try {
      const tx = await promise
      await tx.wait()
      return false
    } catch (e) {
      return (
        String(e.message || e).includes(part) ||
        String(e.data || '').includes(part)
      )
    }
  }

  // Test 1: Funder1 fund karta hai 0.01 ETH (= $20, minimum $5 se zyada)
  await (await fundMe.connect(funder1).fund({ value: ethers.parseEther('0.01') })).wait()
  const funded1 = await fundMe.getAddressToAmountFunded(funder1Addr)
  check('Test 1: fund 0.01 ETH ($20)', funded1 === ethers.parseEther('0.01'),
    `recorded ${ethers.formatEther(funded1)} ETH`)

  // Test 2: boht kam ETH (0.001 = $2) — revert hona chahiye
  const reverted = await expectRevert(
    fundMe.connect(funder1).fund({ value: ethers.parseEther('0.001') }),
    'You need to spend more ETH',
  )
  check('Test 2: fund 0.001 ETH ($2) revert', reverted, 'minimum $5 wali shart kaam kar rahi hai')

  // Test 3: Funder2 fund karta hai 0.02 ETH — total 0.03
  await (await fundMe.connect(funder2).fund({ value: ethers.parseEther('0.02') })).wait()
  const bal = await provider.getBalance(fundMeAddr)
  check('Test 3: doosra funder 0.02 ETH', bal === ethers.parseEther('0.03'),
    `contract balance ${ethers.formatEther(bal)} ETH`)

  // Test 4: seedha ETH bhejna (receive -> fund) 0.01 ETH — total 0.04
  await (await funder1.sendTransaction({ to: fundMeAddr, value: ethers.parseEther('0.01') })).wait()
  const bal2 = await provider.getBalance(fundMeAddr)
  check('Test 4: seedha ETH (receive)', bal2 === ethers.parseEther('0.04'),
    `contract balance ${ethers.formatEther(bal2)} ETH`)

  // Test 5: price feed version (mock ka version 4 hai)
  const version = await fundMe.getVersion()
  check('Test 5: getVersion()', version === 4n, `feed version ${version}`)

  // Test 6: ghair-owner withdraw kare to revert (SadiqFundMe__NotOwner)
  const notOwnerSelector = ethers.id('SadiqFundMe__NotOwner()').slice(0, 10)
  const notOwner = await expectRevert(fundMe.connect(funder1).withdraw(), notOwnerSelector)
  check('Test 6: non-owner withdraw revert', notOwner, 'sirf owner nikaal sakta hai')

  // Test 7: owner cheaperWithdraw — contract khaali, record saaf
  await (await fundMe.cheaperWithdraw()).wait()
  const balAfter = await provider.getBalance(fundMeAddr)
  const fundedAfter = await fundMe.getAddressToAmountFunded(funder1Addr)
  check('Test 7: owner cheaperWithdraw',
    balAfter === 0n && fundedAfter === 0n,
    `contract balance ${ethers.formatEther(balAfter)} ETH, funder record reset`)

  console.log('')
  console.log(`${passed}/7 tests PASS`)
  if (passed !== 7) process.exit(1)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})