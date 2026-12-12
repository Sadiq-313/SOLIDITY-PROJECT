import { useEffect, useState } from 'react';
import { PenLine, Loader2, Copy, Check, Eraser, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { UseWalletReturn } from '../hooks/useWallet';
import type { VerificationResult } from '../types/signature';
import { getSigner, friendlyWalletError } from '../services/wallet';
import { signMessage, analyzeEIP191 } from '../services/eip191';
import { verifyEIP191 } from '../services/verification';
import { isValidAddress } from '../utils/validation';
import { copyToClipboard } from '../utils/formatting';
import { addHistoryRecord } from '../utils/storage';
import SignatureResult, { ExpandableSection } from '../components/SignatureResult';
import CodeViewer from '../components/CodeViewer';
import WalletConnect from '../components/WalletConnect';

export default function EIP191({ wallet }: { wallet: UseWalletReturn }) {
  const [message, setMessage] = useState('Hello, Dual Signature Verification Studio!');
  const [expectedSigner, setExpectedSigner] = useState('');
  const [signature, setSignature] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  // Default the expected signer to the connected wallet.
  useEffect(() => {
    if (wallet.address && !expectedSigner) setExpectedSigner(wallet.address);
  }, [wallet.address, expectedSigner]);

  const handleSign = async () => {
    setError(null);
    setResult(null);
    if (!wallet.isConnected) {
      setError('Connect your MetaMask wallet first.');
      return;
    }
    if (message.length === 0) {
      setError('Message cannot be empty. Type a message to sign.');
      return;
    }
    setIsSigning(true);
    try {
      const signer = await getSigner();
      // The message is passed EXACTLY as typed — no trim, no normalization.
      const sig = await signMessage(signer, message);
      setSignature(sig);
      const recovered = await Promise.resolve().then(() => {
        // verifyMessage is synchronous, but keep the flow explicit.
        return verifyEIP191(message, sig, expectedSigner || wallet.address || '');
      });
      setResult(recovered);
      addHistoryRecord({
        standard: 'EIP-191',
        summary: message,
        message,
        signature: sig,
        walletAddress: wallet.address ?? '',
        status: recovered.isValid ? 'VALID' : 'INVALID',
      });
    } catch (e) {
      setError(friendlyWalletError(e));
    } finally {
      setIsSigning(false);
    }
  };

  const handleVerify = () => {
    setError(null);
    if (!signature) {
      setError('No signature to verify yet — sign the message first, or paste a signature below.');
      return;
    }
    if (!isValidAddress(expectedSigner)) {
      setError('Expected signer must be a valid Ethereum address.');
      return;
    }
    setIsVerifying(true);
    try {
      // NOTE: message is used byte-for-byte, exactly as typed.
      setResult(verifyEIP191(message, signature, expectedSigner));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleCopyMessage = async () => {
    const ok = await copyToClipboard(message);
    if (ok) {
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2000);
    }
  };

  const handleClear = () => {
    setMessage('');
    setExpectedSigner(wallet.address ?? '');
    setSignature('');
    setResult(null);
    setError(null);
  };

  const analysis = signature && result?.recoveredAddress ? analyzeEIP191(message, signature) : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-3xl font-bold text-slate-900 dark:text-white">
          <PenLine className="h-5 w-5 text-violet-500" /> EIP-191 Signer
        </h2>
        <p className="mt-1 text-base text-slate-600 dark:text-slate-300">
          Personal-message signing. Your message is prefixed with{' '}
          <code className="rounded bg-slate-200 px-1 font-mono text-sm dark:bg-white/10">"\x19Ethereum Signed Message:\n" + length</code>{' '}
          before hashing — MetaMask shows you exactly what you are signing.
        </p>
      </div>

      <WalletConnect wallet={wallet} />

      {error && (
        <div className="flex items-start gap-2 rounded-2xl bg-red-500/10 p-6 text-base font-medium text-red-600 ring-1 ring-red-500/30 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Form */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
          <div>
            <label htmlFor="eip191-message" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">
              Message to sign
            </label>
            <textarea
              id="eip191-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              placeholder="Type the exact message you want to sign…"
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-black/30 dark:text-white"
            />
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {message.length} characters · {new TextEncoder().encode(message).length} bytes — preserved exactly, never trimmed.
            </p>
          </div>

          <div>
            <label htmlFor="eip191-expected" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">
              Expected signer address
            </label>
            <input
              id="eip191-expected"
              value={expectedSigner}
              onChange={(e) => setExpectedSigner(e.target.value)}
              placeholder="0x…"
              spellCheck={false}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-black/30 dark:text-white"
            />
            {expectedSigner && !isValidAddress(expectedSigner) && (
              <p className="mt-1 text-sm font-medium text-red-500">Not a valid Ethereum address.</p>
            )}
          </div>

          <div>
            <label htmlFor="eip191-signature" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">
              Signature <span className="font-normal text-slate-500">(paste one to verify without signing)</span>
            </label>
            <textarea
              id="eip191-signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              rows={3}
              placeholder="0x… (appears here after signing)"
              spellCheck={false}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:border-white/15 dark:bg-black/30 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              onClick={handleSign}
              disabled={isSigning || !wallet.isConnected}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-3 text-base font-semibold text-white shadow-lg shadow-violet-500/25 hover:opacity-90 disabled:opacity-50"
            >
              {isSigning ? <Loader2 className="h-4 w-4 animate-spin" /> : <PenLine className="h-4 w-4" />}
              {isSigning ? 'Waiting for MetaMask…' : 'Sign Message'}
            </button>
            <button
              onClick={handleVerify}
              disabled={isVerifying || !signature}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" /> Verify Signature
            </button>
            <button
              onClick={handleCopyMessage}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-base font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15"
            >
              {copiedMsg ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              {copiedMsg ? 'Copied!' : 'Copy Message'}
            </button>
            <button
              onClick={handleClear}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-base font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15"
            >
              <Eraser className="h-4 w-4" /> Clear Form
            </button>
          </div>
          {!wallet.isConnected && (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              The Sign button is disabled until a wallet is connected — the app never pretends to sign without one.
            </p>
          )}
        </div>

        {/* Result + analysis */}
        <div className="space-y-4">
          {result ? (
            <SignatureResult result={result} signature={signature} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
              <ShieldCheck className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">No signature yet</p>
              <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
                Sign the message above, or paste an existing signature and click Verify.
              </p>
            </div>
          )}

          {analysis && (
            <ExpandableSection title="Signature Analysis — EIP-191 internals">
              <div className="space-y-4 text-base">
                <div>
                  <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Original message (exact)</p>
                  <CodeViewer value={analysis.originalMessage} label="message" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">EIP-191 prefix</p>
                    <CodeViewer value={analysis.prefix} label="prefix" />
                  </div>
                  <div>
                    <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Message hash (keccak-256 of prefixed message)</p>
                    <CodeViewer value={analysis.messageHash} label="hashMessage" />
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Prefixed message (hex)</p>
                  <CodeViewer value={analysis.prefixedHex} label="prefixed bytes" />
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Recovered signer</p>
                  <CodeViewer value={analysis.recoveredAddress} label="address" />
                </div>
                <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  The hash is keccak-256 over <code className="font-mono">"\x19Ethereum Signed Message:\n" + len + message</code>.
                  The <code className="font-mono">\x19</code> byte prevents a signed message from ever being mistaken for a real transaction.
                </p>
              </div>
            </ExpandableSection>
          )}
        </div>
      </div>
    </div>
  );
}
