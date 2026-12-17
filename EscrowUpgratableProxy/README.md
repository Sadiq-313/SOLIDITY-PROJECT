# Sadiq Escrow — Upgradeable Proxy Escrow

An escrow system for a buyer, a seller and an arbitrator, behind a
UUPS upgradeable proxy. The buyer locks ETH in the contract, the
seller does the work, and the funds move only when the buyer
releases them — or when the arbitrator settles a dispute.

## How it works

1. **Create** — the buyer creates a deal with the seller address,
   arbitrator address and amount.
2. **Deposit** — the buyer deposits the exact amount into escrow.
3. **Accept** — the seller accepts the funded deal.
4. **Release** — when the work is done, the buyer releases the ETH
   to the seller.
5. **Refund** — instead of completing, the seller can refund the
   buyer.
6. **Dispute** — buyer or seller can raise a dispute; funds stay
   locked until the arbitrator resolves it by paying the seller or
   refunding the buyer.

The contract sits behind an OpenZeppelin UUPS proxy. V1 has the full
escrow flow. V2 adds a version bump and helpers that report whether
a deal is still active (`isDealActive`, `activeDealCount`). The
proxy address stays the same after the upgrade and existing deals
and locked ETH are untouched. Only the owner can upgrade.

## Files

- `contracts/SadiqEscrowV1.sol` — main escrow contract
- `contracts/SadiqEscrowV2.sol` — upgraded escrow with active-deal helpers
- `test/SadiqEscrow.t.sol` — 9 Foundry tests
- `script/escrow-demo.js` — demo with 7 checks on Anvil

## Local check

Install the dependencies the first time (lib/ is not pushed to GitHub):

```
forge install OpenZeppelin/openzeppelin-contracts@v5.4.0 --no-commit --no-git
forge install foundry-rs/forge-std --no-commit --no-git
npm install
```

Then:

```
forge build
forge test
```

Run Anvil in one terminal and leave it running:

```
anvil
```

Run the demo in another terminal:

```
node script/escrow-demo.js
```

It should end with **7/7 PASS**: a deal created, funded, accepted
and released; a dispute refunded by the arbitrator; then an upgrade
to V2 with an open 3 ETH deal surviving it and completing normally
afterwards.
