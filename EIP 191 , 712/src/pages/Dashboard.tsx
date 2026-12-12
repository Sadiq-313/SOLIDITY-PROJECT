import { PenLine, Braces, ShieldCheck, FlaskConical, ArrowRight, Wallet, Network, History as HistoryIcon, ShieldAlert } from 'lucide-react';
import type { PageId } from '../types/signature';
import type { UseWalletReturn } from '../hooks/useWallet';
import WalletConnect from '../components/WalletConnect';
import { loadHistory } from '../utils/storage';
import { formatRelativeTime, shortenAddress, truncateText } from '../utils/formatting';
import { standardLabel } from '../services/verification';

interface DashboardProps {
  wallet: UseWalletReturn;
  onNavigate: (page: PageId) => void;
}

export default function Dashboard({ wallet, onNavigate }: DashboardProps) {
  const history = loadHistory();
  const recent = history.slice(0, 5);
  const validCount = history.filter((h) => h.status === 'VALID').length;
  const eip191Count = history.filter((h) => h.standard === 'EIP-191').length;
  const eip712Count = history.filter((h) => h.standard === 'EIP-712').length;

  const cards = [
    {
      id: 'eip191' as PageId,
      title: 'EIP-191 Signer',
      description: 'Sign a plain-text personal message with the Ethereum prefix.',
      icon: PenLine,
      gradient: 'from-violet-500 to-purple-600',
      cta: 'Sign a message',
    },
    {
      id: 'eip712' as PageId,
      title: 'EIP-712 Signer',
      description: 'Sign typed structured data with a domain, types, and message.',
      icon: Braces,
      gradient: 'from-blue-500 to-cyan-500',
      cta: 'Sign typed data',
    },
    {
      id: 'verifier' as PageId,
      title: 'Signature Verifier',
      description: 'Recover the signer from any EIP-191 or EIP-712 signature.',
      icon: ShieldCheck,
      gradient: 'from-emerald-500 to-teal-500',
      cta: 'Verify a signature',
    },
    {
      id: 'lab' as PageId,
      title: 'Testing Lab',
      description: 'Run 8 real cryptographic tests — tampered messages, wrong signers, cross-standard checks.',
      icon: FlaskConical,
      gradient: 'from-amber-500 to-orange-500',
      cta: 'Run the tests',
    },
  ];

  return (
    <div className="space-y-6">
      <WalletConnect wallet={wallet} />

      {/* Status stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Wallet className="h-4 w-4" />
            <span className="text-sm font-medium uppercase tracking-wide">Wallet</span>
          </div>
          <p className="mt-2 truncate font-mono text-base font-bold text-slate-900 dark:text-white">
            {wallet.isConnected && wallet.address ? shortenAddress(wallet.address, 6) : 'Not connected'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {wallet.isConnected ? 'Ready to sign' : 'Connect MetaMask to sign'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Network className="h-4 w-4" />
            <span className="text-sm font-medium uppercase tracking-wide">Network</span>
          </div>
          <p className="mt-2 truncate text-base font-bold text-slate-900 dark:text-white">
            {wallet.networkName ?? '—'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {wallet.chainId !== null ? `Chain ID ${wallet.chainId}` : 'No network detected'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <HistoryIcon className="h-4 w-4" />
            <span className="text-sm font-medium uppercase tracking-wide">Signatures</span>
          </div>
          <p className="mt-2 text-base font-bold text-slate-900 dark:text-white">
            {history.length} total · {validCount} valid
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {eip191Count} EIP-191 · {eip712Count} EIP-712
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <ShieldAlert className="h-4 w-4" />
            <span className="text-sm font-medium uppercase tracking-wide">Security</span>
          </div>
          <p className="mt-2 text-base font-bold text-slate-900 dark:text-white">Off-chain only</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">Signing ≠ transaction · no gas</p>
        </div>
      </div>

      {/* Entry points */}
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              onClick={() => onNavigate(card.id)}
              className="group rounded-2xl border border-slate-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg dark:bg-white/5"
            >
              <div className={`inline-flex rounded-xl bg-gradient-to-br ${card.gradient} p-2.5 shadow-lg`}>
                <Icon className="h-5 w-5 text-white" />
              </div>
              <h3 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">{card.title}</h3>
              <p className="mt-1 text-base text-slate-600 dark:text-slate-300">{card.description}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-base font-semibold text-violet-600 dark:text-violet-300">
                {card.cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Recent activity */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Recent signature activity</h2>
          <button
            onClick={() => onNavigate('history')}
            className="text-base font-semibold text-violet-600 hover:underline dark:text-violet-300"
          >
            View all
          </button>
        </div>
        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-white/15">
            <HistoryIcon className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-base font-medium text-slate-700 dark:text-slate-200">No signatures yet</p>
            <p className="text-base text-slate-500 dark:text-slate-400">
              Sign your first message with the EIP-191 or EIP-712 signer — it will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 dark:divide-white/10">
            {recent.map((record) => (
              <li key={record.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-medium text-slate-900 dark:text-white">
                    {truncateText(record.summary, 90)}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                    {standardLabel(record.standard)} · {shortenAddress(record.walletAddress)} · {formatRelativeTime(record.timestamp)}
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
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 rounded-xl bg-slate-100 p-4 text-sm leading-relaxed text-slate-500 dark:bg-black/20 dark:text-slate-400">
          History is stored only in this browser&apos;s localStorage. It is a local record of what you signed —
          it is <strong>not</strong> proof of any on-chain execution, because signing itself never touches the chain.
        </p>
      </div>
    </div>
  );
}
