# Sadiq Call Demo — Low-Level `call()`

A hands-on demo of Solidity's low-level `call()`: how one contract
talks to another when there is no interface — by encoding the function
call manually and checking success yourself.

## What this shows

`call()` is low-level, so:

- The function data has to be encoded manually
  (`abi.encodeWithSignature(...)`).
- It does **not** revert automatically if the other side fails — it
  returns a `success` flag that you must check yourself.
- The code runs in the **receiver's** storage, and `msg.sender` inside
  the receiver is the caller contract. (Its sibling `delegatecall`
  runs the other contract's code against the caller's storage instead —
  that is what upgradeable proxies use.)

Sending ETH with `call{value: ...}` is also the recommended way to
transfer ETH from a contract — it forwards all remaining gas, unlike
the old `transfer`/`send` with their fixed 2300 gas stipend.

## Files

- `contracts/SadiqReceiver.sol` — the receiving contract: `number`,
  `message`, `lastSender`, `totalReceived`, `setNumber`, `setMessage`,
  a payable `deposit()`, and `receive()`
- `contracts/SadiqCall.sol` — the caller: `sendEth` (plain ETH via
  `call`), `callSetNumber`, `callSetMessage`, `callDeposit` (ETH and a
  payable function call together, proving `msg.sender` inside the
  receiver is the caller contract), and `callGetNumber` (decoding the
  bytes returned by `call()`)
- `script/call-demo.js` — demo with 5 self-checks on Anvil

## Run locally

1. `forge build`
2. `npm install ethers` (first time only)
3. `anvil` in a separate terminal
4. `node script/call-demo.js` — expected **5/5 PASS**

The demo deploys both contracts on Anvil and checks: sending 0.1 ETH,
setting the number to 42, setting the message, depositing ETH through
a function call, and reading the number back from returned bytes.
