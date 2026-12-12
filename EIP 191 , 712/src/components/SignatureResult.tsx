import { useState } from 'react';
import { CheckCircle2, XCircle, Copy, Check, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import type { VerificationResult } from '../types/signature';
import { copyToClipboard, shortenAddress } from '../utils/formatting';
import CodeViewer from './CodeViewer';

interface SignatureResultProps {
  result: VerificationResult;
  signature: string;
  title?: string;
}

export default function SignatureResult({ result, signature, title = 'Verification Result' }: SignatureResultProps) {
  const [copiedSig, setCopiedSig] = useState(false);

  const handleCopySig = async () => {
    const ok = await copyToClipboard(signature);
    if (ok) {
      setCopiedSig(true);
      window.setTimeout(() => setCopiedSig(false), 2000);
    }
  };

  const isValid = result.isValid;
  return (
    <div className="animate-fade-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:bg-white/5">
      <div
        className={`flex items-center gap-3 px-5 py-4 ${
          isValid ? 'bg-emerald-500/15' : 'bg-red-500/15'
        }`}
      >
        {isValid ? (
          <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-500" />
        ) : (
          <XCircle className="h-7 w-7 shrink-0 text-red-500" />
        )}
        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {title}: {isValid ? 'VALID' : 'INVALID'}
          </h3>
          <p className="text-base text-slate-600 dark:text-slate-300">{result.explanation}</p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-4">
        {result.error && (
          <div className="flex items-start gap-2 rounded-xl bg-red-500/10 p-4 text-base text-red-600 ring-1 ring-red-500/30 dark:text-red-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{result.error}</span>
          </div>
        )}

        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-100 p-4 dark:bg-black/20">
            <dt className="text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Standard</dt>
            <dd className="mt-1 font-semibold text-slate-900 dark:text-white">{result.standard}</dd>
          </div>
          <div className="rounded-xl bg-slate-100 p-4 dark:bg-black/20">
            <dt className="text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Status</dt>
            <dd className={`mt-1 font-semibold ${isValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {isValid ? 'Signature matches the expected signer' : 'Signature does NOT match the expected signer'}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-100 p-4 dark:bg-black/20">
            <dt className="text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Recovered signer</dt>
            <dd className="mt-1 break-all font-mono text-base text-slate-900 dark:text-white">
              {result.recoveredAddress ?? '— could not be recovered —'}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-100 p-4 dark:bg-black/20">
            <dt className="text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Expected signer</dt>
            <dd className="mt-1 break-all font-mono text-base text-slate-900 dark:text-white">
              {result.expectedAddress ?? '—'}
            </dd>
          </div>
        </dl>

        {result.recoveredAddress && result.expectedAddress && (
          <p className="text-base text-slate-600 dark:text-slate-300">
            Comparison: <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-sm dark:bg-white/10">{shortenAddress(result.recoveredAddress)}</code>
            {' '}{result.recoveredAddress.toLowerCase() === result.expectedAddress.toLowerCase() ? '===' : '≠'}{' '}
            <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-sm dark:bg-white/10">{shortenAddress(result.expectedAddress)}</code>
          </p>
        )}

        {signature && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Signature</span>
              <button
                onClick={handleCopySig}
                className="inline-flex items-center gap-1 rounded-lg px-4 py-3 text-sm font-semibold text-violet-600 hover:bg-violet-500/10 dark:text-violet-300"
              >
                {copiedSig ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedSig ? 'Copied!' : 'Copy signature'}
              </button>
            </div>
            <CodeViewer value={signature} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Small expandable wrapper used by the analysis panels. */
export function ExpandableSection({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:bg-white/5">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between px-5 py-4 text-left">
        <span className="text-base font-semibold text-slate-900 dark:text-white">{title}</span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
      </button>
      {open && <div className="border-t border-slate-200 px-5 py-4">{children}</div>}
    </div>
  );
}
