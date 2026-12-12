# Sadiq Foundry Demo

A small Solidity project that practises the complete Foundry workflow:
build, test, deploy with a Solidity script, then read and write contract
state with Cast.

## Contract

`SadiqFoundryDemo` stores one number.

- The constructor sets the initial number (zero is rejected).
- `setNumber(uint256)` updates the number (zero reverts with
  `SadiqFoundryDemo__ZeroNotAllowed`).
- `increment()` adds 1.
- `getNumber()` returns the current number.
- Every change emits `NumberUpdated(previousNumber, newNumber)`.

## Structure

```text
sadiq-foundry-demo/
|-- contracts/SadiqFoundryDemo.sol          # the contract
|-- test/SadiqFoundryDemo.t.sol             # 5 Foundry tests
|-- script/DeploySadiqFoundryDemo.s.sol     # Solidity deploy script
|-- foundry.toml
|-- remappings.txt
`-- README.md
```

## Run it locally

Install the test library once:

```bash
forge install foundry-rs/forge-std --no-commit --no-git
```

Build and test:

```bash
forge build
forge test
```

Expected: `Compiler run successful` and **5 tests passed**.

Start Anvil in one terminal and leave it running:

```bash
anvil
```

In a second terminal, deploy with the Solidity script. The key below is
Anvil's well-known local test account 0 key — it is public, holds only
test ETH, and must never be used on a real network:

```bash
forge script script/DeploySadiqFoundryDemo.s.sol \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast
```

The script prints the deployed address and the initial number (10).
On a fresh Anvil the address is usually
`0x5FbDB2315678afecb367f032d93F642f64180aa3`; always use the address
your own run prints.

## Read and write with Cast

Replace `<ADDRESS>` with your deployed address.

Read the number (no gas, no key needed):

```bash
cast call <ADDRESS> "getNumber()(uint256)" --rpc-url http://127.0.0.1:8545
# 10
```

Change it, then read again:

```bash
cast send <ADDRESS> "setNumber(uint256)" 42 \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

cast call <ADDRESS> "getNumber()(uint256)" --rpc-url http://127.0.0.1:8545
# 42

cast send <ADDRESS> "increment()" \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

cast call <ADDRESS> "getNumber()(uint256)" --rpc-url http://127.0.0.1:8545
# 43
```

`setNumber(0)` reverts with `SadiqFoundryDemo__ZeroNotAllowed` — try it
to see a custom error coming back from Cast.

## Deploying to Sepolia (optional)

Use your own wallet and your own Sepolia RPC URL. Keep your private key
in your local environment only — never commit it and never share it:

```bash
forge script script/DeploySadiqFoundryDemo.s.sol \
  --rpc-url $SEPOLIA_RPC_URL \
  --private-key $PRIVATE_KEY \
  --broadcast
```

Whoever deploys is simply the deployer; this contract has no owner.
