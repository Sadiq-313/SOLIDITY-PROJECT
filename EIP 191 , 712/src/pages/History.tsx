import { useEffect, useState } from 'react';
import { History as HistoryIcon, Trash2, Copy, Check, Eraser, AlertTriangle } from 'lucide-react';
import type { HistoryRecord } from '../types/signature';
import { loadHistory, removeHistoryRecord, clearHistory } from '../utils/storage';
import { formatTimestamp, formatRelativeTime, copyToClipboard, shortenAddress, truncateText } from '../utils/formatting';
import { standardLabel } from '../services/verification';

export default function History() {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const refresh = () => setRecords(loadHistory());

  useEffect(() => {
    refresh();
    const handler = () => refresh();
    window.addEventListener('dsvs-history-changed', handler);
    return () => window.removeEventListener('dsvs-history-changed', handler);
  }, []);

  const handleCopy = async (record: HistoryRecord) => {
    const ok = await copyToClipboard(record.signature);
    if (ok) {
      setCopiedId(record.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleRemove = (id: string) => {
    removeHistoryRecord(id);
    refresh();
  };

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 4000);
      return;
    }
    clearHistory();
    setConfirmClear(false);
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-3xl font-bold text-slate-900 dark:text-white">
            <HistoryIcon className="h-5 w-5 text-violet-500" /> Signature History
          </h2>
          <p className="mt-1 max-w-2xl text-base text-slate-600 dark:text-slate-300">
            Every signature you create in this studio, stored only in this browser&apos;s localStorage.
          </p>
        </div>
        {records.length > 0 && (
          <button
            onClick={handleClear}
            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-base font-semibold text-white ${
              confirmClear ? 'bg-red-700' : 'bg-red-600 hover:bg-red-700'
            }`}
          >
            <Eraser className="h-4 w-4" />
            {confirmClear ? 'Click again to confirm clear' : 'Clear all history'}
          </button>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-base text-amber-800 dark:text-amber-200">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Local history is <strong>not proof of on-chain execution</strong>. Signing is off-chain — these records
          only show what was signed in this browser. They contain no private keys or seed phrases, only public
          signatures and addresses.
        </span>
      </div>

      {records.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-white/15">
          <HistoryIcon className="mx-auto h-10 w-10 text-slate-400" />
          <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">History is empty</p>
          <p className="mt-1 text-base text-slate-500 dark:text-slate-400">
            Sign a message with the EIP-191 or EIP-712 signer and it will be saved here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-base text-slate-500 dark:text-slate-400">
            {records.length} record{records.length === 1 ? '' : 's'} ·{' '}
            {records.filter((r) => r.status === 'VALID').length} valid ·{' '}
            {records.filter((r) => r.status === 'INVALID').length} invalid
          </p>
          {records.map((record) => (
            <article key={record.id} className="animate-fade-in rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="break-words text-base font-semibold text-slate-900 dark:text-white">
                    {truncateText(record.summary, 140)}
                  </p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {standardLabel(record.standard)} · {shortenAddress(record.walletAddress)} ·{' '}
                    {formatTimestamp(record.timestamp)} ({formatRelativeTime(record.timestamp)})
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-sm font-bold ${
                    record.status === 'VALID'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                      : 'bg-red-500/15 text-red-600 dark:text-red-300'
                  }`}
                >
                  {record.status}
                </span>
              </div>
              <p className="mt-3 break-all font-mono text-sm text-slate-600 dark:text-slate-300">{record.signature}</p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => void handleCopy(record)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15"
                >
                  {copiedId === record.id ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === record.id ? 'Copied!' : 'Copy signature'}
                </button>
                <button
                  onClick={() => handleRemove(record.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-red-600 ring-1 ring-red-500/30 hover:bg-red-500/10 dark:bg-white/10 dark:ring-red-500/30"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
