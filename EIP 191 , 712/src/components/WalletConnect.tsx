import { useState } from 'react';
import { Wallet, AlertTriangle, CheckCircle2, Copy, Check, ExternalLink, PlugZap } from 'lucide-react';
import type { UseWalletReturn } from '../hooks/useWallet';
import { shortenAddress } from '../utils/formatting';
import { copyToClipboard } from '../utils/formatting';

export default function WalletConnect({ wallet }: { wallet: UseWalletReturn }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!wallet.address) return;
    const ok = await copyToClipboard(wallet.address);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!wallet.hasWallet) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
          <div>
            <h3 className="font-semibold text-slate-900 dark:text-white">No wallet detected</h3>
            <p className="mt-1 text-base text-slate-600 dark:text-slate-300">
              MetaMask was not found in this browser. Install it to connect and sign real messages.
            </p>
            <a
              href="https://metamask.io/download/"
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-3 text-base font-semibold text-white hover:bg-amber-600"
            >
              Install MetaMask <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (!wallet.isConnected) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:bg-white/5">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-500">
              <PlugZap className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">Wallet not connected</h3>
              <p className="mt-0.5 text-base text-slate-600 dark:text-slate-300">
                Connect MetaMask to sign messages. Nothing is signed until you approve it in MetaMask.
              </p>
              {wallet.error && <p className="mt-2 text-base font-medium text-red-500">{wallet.error}</p>}
            </div>
          </div>
          <button
            onClick={() => void wallet.connect()}
            disabled={wallet.isConnecting}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-3 text-base font-semibold text-white shadow-lg shadow-violet-500/25 hover:opacity-90 disabled:opacity-50"
          >
            <Wallet className="h-4 w-4" />
            {wallet.isConnecting ? 'Waiting for MetaMask…' : 'Connect MetaMask'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-500" />
          <div>
            <p className="text-base font-semibold text-slate-900 dark:text-white">Wallet connected</p>
            <p className="font-mono text-base text-slate-600 dark:text-slate-300">
              {wallet.address} · {wallet.networkName} (Chain {wallet.chainId})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-white dark:bg-white/10 dark:text-slate-200 dark:ring-white/10"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : `Copy ${shortenAddress(wallet.address ?? '')}`}
          </button>
          <button
            onClick={wallet.disconnect}
            className="rounded-lg bg-white px-4 py-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-white dark:bg-white/10 dark:text-slate-200 dark:ring-white/10"
          >
            Disconnect
          </button>
        </div>
      </div>
      {wallet.error && <p className="mt-3 text-base font-medium text-red-500">{wallet.error}</p>}
    </div>
  );
}
