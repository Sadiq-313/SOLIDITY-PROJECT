# Dual Signature Verification Studio

A complete, production-quality Web3 application for signing and verifying Ethereum
messages with **EIP-191** (personal messages) and **EIP-712** (typed structured data)
— using real MetaMask signatures and real cryptographic recovery. No mock signatures,
no fake verification.

## Features

- **Real MetaMask integration** (ethers.js v6 `BrowserProvider`): connect, shortened
  address, chain ID + network name, `accountsChanged` / `chainChanged` listeners,
  clear errors for missing wallet, rejected requests, and pending requests.
- **EIP-191 Signer** — `signer.signMessage()` / `ethers.verifyMessage()`. The message
  is preserved **exactly** (no trim/normalize) for verification. Copy Message,
  Copy Signature, Verify Signature, Clear Form.
- **EIP-712 Signer** — `signer.signTypedData()` / `ethers.verifyTypedData()`.
  Editable domain (name, version, chain ID, optional verifying contract), editable
  type definitions (add/remove fields and types, nested structs, arrays), primary-type
  selector, JSON editor with validation, human-readable typed-data preview.
  Default domain `{ name: "Dual Signature Verification Studio", version: "1", chainId: 1 }`,
  type `Message { content: string, nonce: uint256 }`, value `{ content: "Hello Ethereum!", nonce: 1 }`.
- **Unified Signature Verifier** — EIP-191 and EIP-712 modes. Recovers the signer with
  the correct ethers function and only reports VALID when recovery succeeds **and**
  the recovered address matches the expected signer. Hex format alone is never enough.
- **Signature Testing Laboratory** — 8 tests using real cryptography with a fresh
  random lab wallet (`ethers.Wallet.createRandom()`, clearly labelled, never your
  wallet): correct signature, tampered message, wrong address, changed domain,
  changed message, changed nonce, and both cross-standard submissions.
- **Signature Analysis Panel** — expandable internals: EIP-191 prefix, `hashMessage`,
  prefixed bytes; EIP-712 domain separator (`TypedDataEncoder.hashDomain`), struct hash
  (`hashStruct`), final digest (`TypedDataEncoder.hash`), recovered signer.
- **Signature History** — localStorage only (standard, summary, wallet, timestamp,
  status). View, copy, remove one, clear all. Clearly labelled as **not** proof of
  on-chain execution.
- **Documentation** — plain-language guides: EIP, EIP-191, EIP-712, digital signatures,
  private keys, addresses, hashing, Keccak-256, domain separator, struct hash,
  signature recovery, nonce, replay attacks, and EIP-191 vs EIP-712.
- **Premium dark UI** — charcoal surfaces, purple/blue accents, glass effects,
  collapsible sidebar, working dark/light theme toggle, responsive, with loading,
  disconnected-wallet, empty-history, unknown-network, and failure states.

## Tech Stack

React 19 · Vite · TypeScript · Tailwind CSS v3 · ethers.js v6 · lucide-react

## Installation

```bash
git clone https://github.com/Sadiq-313/web3-dual-signature-verification-studio.git
cd web3-dual-signature-verification-studio
npm install
```

Requires **Node.js 18+** and npm. No environment variables are needed — the app talks
directly to MetaMask in the browser. Nothing is stored on a server.

## Run

```bash
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # type-check (tsc) + production build into dist/
npm run preview  # serve the production build locally
```

## How to test with MetaMask

1. Install [MetaMask](https://metamask.io/download/) in Chrome/Brave/Edge and create
   or import a wallet. **Use a test wallet — never share your seed phrase with anyone.**
2. Run `npm run dev` and open the app.
3. Click **Connect Wallet** and approve in MetaMask. Your shortened address and network
   appear in the top bar.
4. **EIP-191:** type a message → **Sign Message** → approve in MetaMask → the signature,
   recovered address, and VALID/INVALID result appear. Change one character of the
   message and click **Verify Signature** — it must become INVALID.
5. **EIP-712:** keep the defaults or edit the domain/types/message → **Sign Typed Data**
   → MetaMask shows the data as a readable form → approve → verify the result and open
   the analysis panel to inspect the domain separator, struct hash, and digest.
   Change the chain ID in the domain to a value different from your wallet network and
   note the warning — a verifier expecting the wallet's chain would reject it.
6. **Verifier:** paste a signature from step 4/5 with its original inputs and the signer
   address → VALID. Paste the same signature with a tampered message → INVALID.
7. **Testing Lab:** click **Run all 8 tests** — all eight should behave as expected,
   using a fresh random lab wallet (not yours).
8. **History:** signatures you create are saved locally; copy or delete them there.

### Network note

Signing works on **any** network — no ETH or gas is needed, because signing is
off-chain. For EIP-712, the domain `chainId` should match the network your wallet is
on (e.g. `1` for Mainnet, `11155111` for Sepolia), otherwise a verifier that checks
the chain ID will reject the signature. The app warns you when they differ.

## Architecture

```
src/
├── main.tsx                  # React entry point
├── App.tsx                   # State-based navigation, theme, layout shell
├── types/signature.ts        # Shared types (standards, history, domain, wallet)
├── hooks/useWallet.ts        # MetaMask state: connect, listeners, disconnect
├── services/
│   ├── wallet.ts             # BrowserProvider, connect, error mapping
│   ├── eip191.ts             # signMessage / verifyMessage / hashMessage / prefix
│   ├── eip712.ts             # signTypedData / verifyTypedData / encoder helpers
│   └── verification.ts       # Unified verify: valid only if recovery + address match
├── utils/
│   ├── validation.ts         # Address, signature-format, domain, types, message checks
│   ├── formatting.ts         # Shorten address, timestamps, clipboard, networks
│   └── storage.ts            # localStorage history + theme persistence
├── components/
│   ├── Sidebar.tsx           # Collapsible navigation
│   ├── Navbar.tsx            # Top bar: network, wallet button, theme toggle
│   ├── WalletConnect.tsx     # Wallet status card / no-wallet / disconnected states
│   ├── SignatureResult.tsx   # VALID/INVALID result card + expandable section
│   └── CodeViewer.tsx        # Copyable code block
└── pages/
    ├── Dashboard.tsx         # Status, stats, recent activity, entry points
    ├── EIP191.tsx            # Personal-message signer + analysis panel
    ├── EIP712.tsx            # Typed-data signer, type editor, JSON editor, preview
    ├── Verifier.tsx          # Unified EIP-191 / EIP-712 verifier
    ├── TestingLab.tsx        # 8 real-crypto tests with a random lab wallet
    ├── History.tsx           # localStorage history management
    └── Documentation.tsx     # Plain-language learning guide
```

Navigation is state-based (no router dependency) — every sidebar item switches the
rendered page, and all buttons perform real actions.

## Security notes

- **Never** enter a private key or seed phrase anywhere in this app (or any website).
  The app never asks for them; MetaMask signs inside the wallet.
- Signing is **not** a transaction: nothing is sent on-chain and no gas is paid.
  A signature only matters when an app or smart contract verifies it.
- EIP-712 does **not** automatically prevent replay attacks. The domain binds the
  signature to an app/chain/contract, but the verifier must still check the nonce,
  deadline, chain ID, and verifying contract.
- This module implements the **personal-message variant** of EIP-191 (the
  `"\x19Ethereum Signed Message:\n"` prefix). Not every EIP-191 signature uses it.
- History lives only in your browser's localStorage and proves nothing on-chain.
