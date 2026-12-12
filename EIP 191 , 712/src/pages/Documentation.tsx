import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import CodeViewer from '../components/CodeViewer';

interface DocSection {
  title: string;
  body: string;
  example?: string;
  exampleLabel?: string;
}

const SECTIONS: DocSection[] = [
  {
    title: 'What is EIP?',
    body: 'EIP stands for Ethereum Improvement Proposal. It is a public design document that proposes a new feature, process, or standard for Ethereum. Anyone can write one; the community discusses it, and if it is accepted it becomes part of how Ethereum works. EIP-191 and EIP-712 are two such standards — they define how wallets should sign data so that every app and wallet agrees on the result.',
  },
  {
    title: 'What is EIP-191?',
    body: 'EIP-191 defines how to sign a plain message. The wallet takes your message, adds the prefix "\\x19Ethereum Signed Message:\\n" plus the message length, hashes the result with keccak-256, and signs that hash with your private key. The \\x19 byte at the start is a safety marker: it guarantees a signed message can never be confused with a real Ethereum transaction. This studio implements the personal-message variant of EIP-191 — the one MetaMask shows as "Sign this message".',
    example: 'Message: "Hello Ethereum!"\nPrefixed: "\\x19Ethereum Signed Message:\\n16Hello Ethereum!"\nHash: keccak256(prefixed bytes) → signed with your private key',
    exampleLabel: 'How a message is prepared',
  },
  {
    title: 'What is EIP-712?',
    body: 'EIP-712 defines how to sign structured, typed data — like a form with named fields and types. Instead of signing an opaque hash, the wallet shows you the actual data in a readable form: the app name, the fields, and their values. The signed digest combines a domain separator (which app, which chain, which contract) with a hash of the data itself. Because the data is typed, a signature for one app or chain cannot silently be reused somewhere else — as long as the domain is checked.',
    example: 'domain: { name: "My App", version: "1", chainId: 1 }\ntypes: { Message: [{ name: "content", type: "string" }, { name: "nonce", type: "uint256" }] }\nmessage: { content: "Hello Ethereum!", nonce: 1 }',
    exampleLabel: 'A complete EIP-712 payload',
  },
  {
    title: 'What is a digital signature?',
    body: 'A digital signature is a piece of data that proves a specific private key was used to approve a specific message — without ever revealing the private key. It has three parts: r and s (the cryptographic proof) and v (a recovery value). Anyone with the message and the signature can run a recovery function and find out which address signed it. If the message changes by even one character, recovery gives a completely different address.',
  },
  {
    title: 'What is a private key?',
    body: 'A private key is a secret 256-bit number that controls an Ethereum account. Whoever holds it can sign anything as that account — messages, transactions, approvals. It must never be shared, typed into a website, or stored in an app. This studio never asks for your private key or seed phrase: MetaMask keeps the key inside the wallet and only returns the signature.',
  },
  {
    title: 'What is a public address?',
    body: 'An address is the public identity of an account — derived from the private key through elliptic-curve math and keccak-256 hashing, then shown as a 0x… 40-hex-character string. It is safe to share. Anyone can verify a signature against an address, but nobody can work backwards from the address to the private key.',
  },
  {
    title: 'What is hashing?',
    body: 'Hashing turns any input into a fixed-size fingerprint. The same input always gives the same hash, a tiny change gives a totally different hash, and you cannot reverse a hash back into the original input. Signatures actually sign a hash of the message, not the raw message — which is why a changed message produces a different recovered signer.',
  },
  {
    title: 'What is Keccak-256?',
    body: 'Keccak-256 is the hash function Ethereum uses everywhere — for message hashes, domain separators, struct hashes, and addresses. It produces a 32-byte (256-bit) output. Note: it is the original Keccak padding, which is slightly different from the standardised SHA-3. In ethers.js you use it via ethers.keccak256(), ethers.hashMessage(), and the TypedDataEncoder.',
  },
  {
    title: 'What is a domain separator?',
    body: 'The domain separator is a single hash that uniquely identifies the signing context: the app name, version, chain ID, and optionally the verifying contract address. It is the keccak-256 hash of the EIP712Domain struct. Including it in every signature means a signature made for "App A on chain 1" cannot be replayed as if it were for "App B on chain 137".',
    example: 'domainSeparator = keccak256(\n  keccak256("EIP712Domain(string name,string version,uint256 chainId)")\n  ‖ keccak256("Dual Signature Verification Studio")\n  ‖ keccak256("1")\n  ‖ 1\n)',
    exampleLabel: 'Conceptually',
  },
  {
    title: 'What is a struct hash?',
    body: 'The struct hash is the keccak-256 hash of one typed-data struct: first the hash of the type definition itself (e.g. "Message(string content,uint256 nonce)"), then the hashed/encoded values of each field, concatenated and hashed together. Change any field value and the struct hash changes — which changes the final digest and invalidates the signature.',
  },
  {
    title: 'What is signature recovery?',
    body: 'Recovery (ECDSA recover) takes a message hash and a signature and computes the public key — and therefore the address — that must have signed it. It does not need the private key. That is the whole basis of verification in this studio: recover the signer from the signature, then compare it with the expected address.',
  },
  {
    title: 'What is a nonce?',
    body: 'A nonce is a number used once. In typed-data signing, a common pattern is to include a nonce in the signed message and have the verifier remember which nonces have already been used. Once a nonce is spent, the same signature cannot be accepted a second time — even though the signature itself is still cryptographically valid.',
  },
  {
    title: 'What are replay attacks?',
    body: 'A replay attack reuses a valid signature in a place it was not meant for — a different app, a different chain, or a second time on the same app. EIP-712 helps because the domain (app, chain, contract) is baked into the digest, but it does NOT automatically prevent all replays. The verifier must also check the chain ID, the verifying contract, the nonce, and any deadline. A signature is only safe when the verifier checks all of those.',
  },
  {
    title: 'Difference between EIP-191 and EIP-712',
    body: 'EIP-191 signs plain text with a simple prefix — quick, human-readable, and ideal for "prove you own this wallet" logins. EIP-712 signs structured typed data with a domain — the wallet shows a readable form, and the signature is bound to a specific app, chain, and contract. Use EIP-191 for simple messages and EIP-712 when the data has a real structure (orders, permits, votes, approvals) that a contract will later verify.',
    example: 'EIP-191:  signMessage("Hello")            → prefix "\\x19Ethereum Signed Message:\\n5"\nEIP-712:  signTypedData(domain, types, value) → digest keccak256("\\x19\\x01" ‖ domainSeparator ‖ structHash)\n\nA signature from one standard will NOT verify under the other — try Tests 7 & 8 in the Testing Lab.',
    exampleLabel: 'Side by side',
  },
  {
    title: 'Signing is not a transaction',
    body: 'Nothing in this studio sends a transaction or costs gas. Signing only produces an off-chain cryptographic proof. A signature becomes meaningful only when some application or smart contract checks it — for example, a login server that verifies your address, or a contract that checks a permit before moving tokens. Until then, a signature is just data.',
  },
];

export default function Documentation() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-3xl font-bold text-slate-900 dark:text-white">
          <BookOpen className="h-5 w-5 text-violet-500" /> Documentation
        </h2>
        <p className="mt-1 max-w-2xl text-base text-slate-600 dark:text-slate-300">
          Plain-language explanations of every concept this studio uses — from EIPs and hashing to nonces and replay attacks.
        </p>
      </div>

      <div className="space-y-3">
        {SECTIONS.map((section, i) => {
          const open = openIndex === i;
          return (
            <div key={section.title} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:bg-white/5">
              <button
                onClick={() => setOpenIndex(open ? null : i)}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
              >
                <span className="font-semibold text-slate-900 dark:text-white">{section.title}</span>
                {open ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />}
              </button>
              {open && (
                <div className="border-t border-slate-200 px-5 py-4">
                  <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">{section.body}</p>
                  {section.example && (
                    <div className="mt-3">
                      <CodeViewer value={section.example} label={section.exampleLabel ?? 'Example'} />
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
