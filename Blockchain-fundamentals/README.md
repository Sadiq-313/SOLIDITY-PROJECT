# Blockchain Fundamentals — Notes

Theory notes: how a Bitcoin payment travels from a wallet to a
confirmed block, and how Ethereum extends the idea with smart
contracts.

## How a Bitcoin payment works

1. **Signing** — Your wallet creates a transaction (sender, receiver,
   amount) and signs it with your private key. The signature proves
   the owner approved the payment without revealing the key.
2. **Broadcast** — The signed transaction is sent to the network of
   nodes.
3. **Validation** — Every node checks the signature, that the sender
   actually has the balance, and that the same coins are not being
   spent twice (double spending). Invalid transactions are rejected.
4. **Mining** — Miners collect valid transactions into a block and do
   proof of work: they repeatedly hash the block until the result
   meets the network's difficulty target. This work is what makes
   rewriting history expensive.
5. **Confirmations** — Once the block is added, later blocks build on
   top of it. Each new block is one more confirmation, and the deeper
   a payment is buried, the harder it is to reverse.

No bank checks or moves the payment — the network of nodes enforces
the rules, and miners order transactions into blocks and secure the
chain with proof of work.

## What Ethereum adds

Ethereum keeps the same foundation (wallets, signatures, nodes,
blocks) and adds **smart contracts**: programs stored on the chain
that run under network-enforced rules. Instead of only moving coins,
a transaction can call a contract, and every node executes the same
code and must reach the same result.

That is what makes the rest of these projects possible: token rules
(ERC-20, ERC-721), a lottery that pays its own winner, a stablecoin
engine that liquidates unsafe positions, and bridges that move value
between chains — all enforced by code instead of a middleman.

## Key points

- A private key signs; the network verifies. Whoever holds the key
  controls the funds.
- Nodes enforce the rules and reject invalid transactions.
- Miners/validators order transactions into blocks and secure the
  chain.
- Confirmations show how deeply a payment is buried in the chain.
- Smart contracts let applications enforce their rules in code,
  publicly and automatically.
