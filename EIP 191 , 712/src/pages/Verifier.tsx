import { useState } from 'react';
import { ShieldCheck, Loader2, AlertTriangle, Eraser, Braces, PenLine } from 'lucide-react';
import type { VerificationResult } from '../types/signature';
import { verifyEIP191, verifyEIP712 } from '../services/verification';
import { buildDomain, coerceMessage } from '../services/eip712';
import { parseJsonSafe, isValidAddress, isValidSignatureFormat } from '../utils/validation';
import SignatureResult from '../components/SignatureResult';

type Mode = 'EIP-191' | 'EIP-712';

const DEFAULT_DOMAIN_JSON = JSON.stringify(
  { name: 'Dual Signature Verification Studio', version: '1', chainId: 1 },
  null,
  2,
);
const DEFAULT_TYPES_JSON = JSON.stringify(
  { Message: [{ name: 'content', type: 'string' }, { name: 'nonce', type: 'uint256' }] },
  null,
  2,
);
const DEFAULT_MESSAGE_JSON = JSON.stringify({ content: 'Hello Ethereum!', nonce: 1 }, null, 2);

export default function Verifier() {
  const [mode, setMode] = useState<Mode>('EIP-191');
  const [message, setMessage] = useState('Hello, Dual Signature Verification Studio!');
  const [domainJson, setDomainJson] = useState(DEFAULT_DOMAIN_JSON);
  const [typesJson, setTypesJson] = useState(DEFAULT_TYPES_JSON);
  const [primaryType, setPrimaryType] = useState('Message');
  const [messageJson, setMessageJson] = useState(DEFAULT_MESSAGE_JSON);
  const [signature, setSignature] = useState('');
  const [expectedSigner, setExpectedSigner] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleVerify = () => {
    setError(null);
    setResult(null);
    if (!isValidAddress(expectedSigner)) {
      setError('Expected signer must be a valid Ethereum address.');
      return;
    }
    if (!isValidSignatureFormat(signature)) {
      setError('Signature format is invalid — it must be 0x followed by 130 hex characters (65 bytes). A well-formed hex string alone never proves validity.');
      return;
    }
    setIsVerifying(true);
    try {
      if (mode === 'EIP-191') {
        // Message used exactly as typed — no trim.
        setResult(verifyEIP191(message, signature, expectedSigner));
      } else {
        const d = parseJsonSafe<{ name: string; version: string; chainId: number; verifyingContract?: string }>(domainJson);
        if (!d.ok) throw new Error(`Domain JSON is invalid: ${d.error}`);
        const t = parseJsonSafe<Record<string, { name: string; type: string }[]>>(typesJson);
        if (!t.ok) throw new Error(`Types JSON is invalid: ${t.error}`);
        const v = parseJsonSafe<Record<string, unknown>>(messageJson);
        if (!v.ok) throw new Error(`Message JSON is invalid: ${v.error}`);
        if (!t.value[primaryType]) throw new Error(`Primary type "${primaryType}" is not defined in the types JSON.`);
        const coerced = coerceMessage(t.value, primaryType, v.value);
        setResult(verifyEIP712(buildDomain({ ...d.value, chainId: Number(d.value.chainId) }), t.value, coerced, signature, expectedSigner));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleClear = () => {
    setMessage('Hello, Dual Signature Verification Studio!');
    setSignature('');
    setExpectedSigner('');
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-3xl font-bold text-slate-900 dark:text-white">
          <ShieldCheck className="h-5 w-5 text-emerald-500" /> Signature Verifier
        </h2>
        <p className="mt-1 max-w-2xl text-base text-slate-600 dark:text-slate-300">
          Paste any signature and recover its signer cryptographically. A signature is valid only when recovery
          succeeds <em>and</em> the recovered address matches the expected signer — never just because it looks like hex.
        </p>
      </div>

      {/* Mode toggle */}
      <div className="inline-flex rounded-xl bg-slate-200/70 p-1 dark:bg-white/10">
        {(['EIP-191', 'EIP-712'] as Mode[]).map((m) => (
          <button
            key={m}
            onClick={() => {
              setMode(m);
              setResult(null);
              setError(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-5 py-3 text-base font-semibold transition ${
              mode === m
                ? 'bg-white text-slate-900 shadow dark:bg-violet-600 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            {m === 'EIP-191' ? <PenLine className="h-4 w-4" /> : <Braces className="h-4 w-4" />}
            {m === 'EIP-191' ? 'EIP-191 Verification' : 'EIP-712 Verification'}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl bg-red-500/10 p-6 text-base font-medium text-red-600 ring-1 ring-red-500/30 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
          {mode === 'EIP-191' ? (
            <div>
              <label htmlFor="verifier-message" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">
                Original message <span className="font-normal text-slate-500">(exactly as signed — do not trim)</span>
              </label>
              <textarea
                id="verifier-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={5}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
              />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="verifier-domain" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">Domain JSON</label>
                <textarea
                  id="verifier-domain"
                  value={domainJson}
                  onChange={(e) => setDomainJson(e.target.value)}
                  rows={4}
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm dark:border-white/15 dark:bg-black/30 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="verifier-types" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">Types JSON</label>
                <textarea
                  id="verifier-types"
                  value={typesJson}
                  onChange={(e) => setTypesJson(e.target.value)}
                  rows={5}
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm dark:border-white/15 dark:bg-black/30 dark:text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="verifier-primary" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">Primary type</label>
                  <input
                    id="verifier-primary"
                    value={primaryType}
                    onChange={(e) => setPrimaryType(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="verifier-msg-json" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">Message JSON</label>
                  <textarea
                    id="verifier-msg-json"
                    value={messageJson}
                    onChange={(e) => setMessageJson(e.target.value)}
                    rows={2}
                    spellCheck={false}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm dark:border-white/15 dark:bg-black/30 dark:text-white"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="verifier-signature" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">Signature</label>
            <textarea
              id="verifier-signature"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              rows={3}
              placeholder="0x…"
              spellCheck={false}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm dark:border-white/15 dark:bg-black/30 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="verifier-expected" className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">Expected signer address</label>
            <input
              id="verifier-expected"
              value={expectedSigner}
              onChange={(e) => setExpectedSigner(e.target.value)}
              placeholder="0x…"
              spellCheck={false}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
            />
            {expectedSigner && !isValidAddress(expectedSigner) && (
              <p className="mt-1 text-sm font-medium text-red-500">Not a valid Ethereum address.</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleVerify}
              disabled={isVerifying || !signature}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-3 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 hover:opacity-90 disabled:opacity-50"
            >
              {isVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              Verify Signature
            </button>
            <button
              onClick={handleClear}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-base font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15"
            >
              <Eraser className="h-4 w-4" /> Clear Form
            </button>
          </div>
          <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Uses <code className="font-mono">ethers.verifyMessage</code> for EIP-191 and{' '}
            <code className="font-mono">ethers.verifyTypedData</code> for EIP-712 — real ECDSA recovery, no wallet needed.
            Verification works fully offline; no wallet connection is required on this page.
          </p>
        </div>

        <div>
          {result ? (
            <SignatureResult result={result} signature={signature} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
              <ShieldCheck className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">Nothing verified yet</p>
              <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
                Fill in the {mode} inputs and click Verify — the recovered signer will be compared with the expected signer.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
