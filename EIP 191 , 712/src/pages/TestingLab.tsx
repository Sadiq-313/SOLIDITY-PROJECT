import { useRef, useState } from 'react';
import { ethers } from 'ethers';
import { FlaskConical, Play, CheckCircle2, XCircle, Loader2, AlertTriangle, Info } from 'lucide-react';
import { verifyMessageSignature } from '../services/eip191';
import { buildDomain, coerceMessage, signTypedData, verifyTypedDataSignature } from '../services/eip712';
import type { TypedDataTypes } from '../types/signature';

interface LabTestResult {
  id: number;
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
  explanation: string;
  recovered?: string;
}

const DOMAIN = { name: 'Dual Signature Verification Studio', version: '1', chainId: 1 };
const TYPES: TypedDataTypes = {
  Message: [
    { name: 'content', type: 'string' },
    { name: 'nonce', type: 'uint256' },
  ],
};
const VALUE = { content: 'Hello Ethereum!', nonce: 1 };
const MESSAGE = 'Hello, Dual Signature Verification Studio!';

export default function TestingLab() {
  const [results, setResults] = useState<LabTestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [labAddress, setLabAddress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const walletRef = useRef<ethers.HDNodeWallet | null>(null);

  const runTests = async () => {
    setIsRunning(true);
    setError(null);
    setResults([]);
    try {
      // A fresh, randomly generated test wallet — used ONLY inside this lab.
      // It is never the user's wallet and its key never leaves this page.
      const labWallet = ethers.Wallet.createRandom();
      walletRef.current = labWallet;
      const labAddr = await labWallet.getAddress();
      setLabAddress(labAddr);
      const wrongWallet = ethers.Wallet.createRandom();
      const wrongAddr = await wrongWallet.getAddress();

      const builtDomain = buildDomain(DOMAIN);
      const coerced = coerceMessage(TYPES, 'Message', VALUE as unknown as Record<string, unknown>);

      const sig191 = await labWallet.signMessage(MESSAGE);
      const sig712 = await signTypedData(labWallet, builtDomain, TYPES, coerced);

      const out: LabTestResult[] = [];
      const push = (r: LabTestResult) => out.push(r);
      const matches = (addr: string | null) => addr !== null && addr.toLowerCase() === labAddr.toLowerCase();

      // Test 1 — correct message + correct signature = VALID
      {
        const recovered = verifyMessageSignature(MESSAGE, sig191);
        const valid = matches(recovered);
        push({
          id: 1,
          name: 'Correct message + correct signature',
          expected: 'VALID',
          actual: valid ? 'VALID' : 'INVALID',
          passed: valid,
          explanation: 'The recovered address matches the lab wallet that signed the exact message.',
          recovered,
        });
      }
      // Test 2 — modified message + original signature = INVALID
      {
        const recovered = verifyMessageSignature(`${MESSAGE} (tampered)`, sig191);
        const valid = matches(recovered);
        push({
          id: 2,
          name: 'Modified message + original signature',
          expected: 'INVALID',
          actual: valid ? 'VALID' : 'INVALID',
          passed: !valid,
          explanation: 'Changing even one character changes the prefixed hash, so recovery yields a different address. This is why signatures prove the message was not altered.',
          recovered,
        });
      }
      // Test 3 — wrong expected wallet address = INVALID
      {
        const recovered = verifyMessageSignature(MESSAGE, sig191);
        const valid = recovered.toLowerCase() === wrongAddr.toLowerCase();
        push({
          id: 3,
          name: 'Correct signature, wrong expected address',
          expected: 'INVALID',
          actual: valid ? 'VALID' : 'INVALID',
          passed: !valid,
          explanation: 'Recovery still returns the true signer, but it does not match the wrong expected address — so the check correctly fails.',
          recovered,
        });
      }
      // Test 4 — modified EIP-712 domain = INVALID
      {
        const modifiedDomain = buildDomain({ ...DOMAIN, name: 'A Different App' });
        const recovered = verifyTypedDataSignature(modifiedDomain, TYPES, coerced, sig712);
        const valid = matches(recovered);
        push({
          id: 4,
          name: 'Modified EIP-712 domain (different app name)',
          expected: 'INVALID',
          actual: valid ? 'VALID' : 'INVALID',
          passed: !valid,
          explanation: 'The domain separator is part of the signed digest. A different domain name produces a different separator and digest, so recovery fails to match.',
          recovered,
        });
      }
      // Test 5 — modified EIP-712 message = INVALID
      {
        const modified = coerceMessage(TYPES, 'Message', { content: 'Hello, attacker!', nonce: 1 });
        const recovered = verifyTypedDataSignature(builtDomain, TYPES, modified, sig712);
        const valid = matches(recovered);
        push({
          id: 5,
          name: 'Modified EIP-712 message content',
          expected: 'INVALID',
          actual: valid ? 'VALID' : 'INVALID',
          passed: !valid,
          explanation: 'Changing the content changes the struct hash, which changes the final digest — the original signature no longer matches.',
          recovered,
        });
      }
      // Test 6 — modified EIP-712 nonce = INVALID
      {
        const modified = coerceMessage(TYPES, 'Message', { content: 'Hello Ethereum!', nonce: 2 });
        const recovered = verifyTypedDataSignature(builtDomain, TYPES, modified, sig712);
        const valid = matches(recovered);
        push({
          id: 6,
          name: 'Modified EIP-712 nonce (1 → 2)',
          expected: 'INVALID',
          actual: valid ? 'VALID' : 'INVALID',
          passed: !valid,
          explanation: 'The nonce is part of the signed struct. Bumping it changes the struct hash — this is exactly how nonces stop a signature being replayed.',
          recovered,
        });
      }
      // Test 7 — EIP-191 signature submitted to the EIP-712 verifier
      {
        let recovered: string | null = null;
        let threw = false;
        try {
          recovered = verifyTypedDataSignature(builtDomain, TYPES, coerced, sig191);
        } catch {
          threw = true;
        }
        const valid = !threw && matches(recovered);
        push({
          id: 7,
          name: 'EIP-191 signature → EIP-712 verifier',
          expected: 'INVALID (no match)',
          actual: valid ? 'VALID' : 'INVALID',
          passed: !valid,
          explanation: threw
            ? 'The EIP-191 signature could not even be recovered against the EIP-712 digest — the two standards hash data differently (personal prefix vs 0x1901 domain digest).'
            : 'Recovery produced an unrelated address, not the lab wallet. An EIP-191 signature is meaningless as EIP-712 typed data.',
          recovered: recovered ?? undefined,
        });
      }
      // Test 8 — EIP-712 signature submitted to the EIP-191 verifier
      {
        let recovered: string | null = null;
        let threw = false;
        try {
          recovered = verifyMessageSignature(MESSAGE, sig712);
        } catch {
          threw = true;
        }
        const valid = !threw && matches(recovered);
        push({
          id: 8,
          name: 'EIP-712 signature → EIP-191 verifier',
          expected: 'INVALID (no match)',
          actual: valid ? 'VALID' : 'INVALID',
          passed: !valid,
          explanation: threw
            ? 'The EIP-712 signature could not be recovered against the personal-message hash.'
            : 'Recovery produced an unrelated address, not the lab wallet. The standards are not interchangeable — each signature only verifies under the scheme that created it.',
          recovered: recovered ?? undefined,
        });
      }

      setResults(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lab run failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const passedCount = results.filter((r) => r.passed).length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-3xl font-bold text-slate-900 dark:text-white">
          <FlaskConical className="h-5 w-5 text-amber-500" /> Signature Testing Laboratory
        </h2>
        <p className="mt-1 max-w-2xl text-base text-slate-600 dark:text-slate-300">
          Eight tests, all executed with real cryptography — a fresh random lab wallet signs, then ethers.js
          recovery functions check the results. Nothing here is hardcoded.
        </p>
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-blue-500/30 bg-blue-500/10 p-6 text-base text-blue-800 dark:text-blue-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Lab test wallet — not your wallet.</strong> The lab generates a brand-new random wallet in this
          page only, signs with it, and discards it. Your MetaMask wallet is never touched, and no signature is
          ever sent anywhere. {labAddress && <span className="font-mono text-sm">Lab wallet: {labAddress}</span>}
        </span>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl bg-red-500/10 p-6 text-base font-medium text-red-600 ring-1 ring-red-500/30 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={runTests}
          disabled={isRunning}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-2.5 text-base font-semibold text-white shadow-lg shadow-amber-500/25 hover:opacity-90 disabled:opacity-50"
        >
          {isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {isRunning ? 'Running tests…' : results.length > 0 ? 'Run all 8 tests again' : 'Run all 8 tests'}
        </button>
        {results.length > 0 && (
          <span className={`rounded-full px-3 py-1.5 text-base font-bold ${passedCount === 8 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'}`}>
            {passedCount} / 8 tests behaved as expected
          </span>
        )}
      </div>

      {results.length === 0 && !isRunning ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
          <FlaskConical className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">No test results yet</p>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Click “Run all 8 tests” — each test signs with the lab wallet and verifies with real ethers.js functions.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {results.map((test) => (
            <div
              key={test.id}
              className={`animate-fade-in rounded-2xl border p-6 ${
                test.passed
                  ? 'border-emerald-500/30 bg-emerald-500/5'
                  : 'border-red-500/30 bg-red-500/5'
              }`}
            >
              <div className="flex items-start gap-3">
                {test.passed ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                ) : (
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      Test {test.id}: {test.name}
                    </h3>
                    <span className={`rounded-full px-2 py-0.5 text-sm font-bold ${test.passed ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300' : 'bg-red-500/15 text-red-600 dark:text-red-300'}`}>
                      {test.passed ? 'BEHAVED AS EXPECTED' : 'UNEXPECTED RESULT'}
                    </span>
                  </div>
                  <p className="mt-1 text-base text-slate-600 dark:text-slate-300">
                    Expected: <strong>{test.expected}</strong> · Actual: <strong>{test.actual}</strong>
                  </p>
                  <p className="mt-1 text-base text-slate-600 dark:text-slate-300">{test.explanation}</p>
                  {test.recovered && (
                    <p className="mt-1 break-all font-mono text-sm text-slate-500 dark:text-slate-400">
                      Recovered: {test.recovered}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
