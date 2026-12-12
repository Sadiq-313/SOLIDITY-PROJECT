import { Menu, Moon, Sun, Wallet, LogOut, RefreshCw } from 'lucide-react';
import type { UseWalletReturn } from '../hooks/useWallet';
import { shortenAddress } from '../utils/formatting';
import { isKnownNetwork } from '../utils/formatting';

interface NavbarProps {
  wallet: UseWalletReturn;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenSidebar: () => void;
  pageTitle: string;
}

export default function Navbar({ wallet, theme, onToggleTheme, onOpenSidebar, pageTitle }: NavbarProps) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur dark:border-slate-200 dark:bg-charcoal-950/80">
      <button
        onClick={onOpenSidebar}
        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-base font-bold text-slate-900 dark:text-white sm:text-2xl">{pageTitle}</h1>
        <p className="hidden text-sm text-slate-500 dark:text-slate-400 sm:block">
          {wallet.isConnected
            ? `${wallet.networkName ?? 'Unknown network'} · Chain ID ${wallet.chainId ?? '—'}`
            : 'Wallet not connected — connect MetaMask only when you are ready to sign'}
        </p>
      </div>

      {/* Network indicator */}
      {wallet.isConnected && wallet.chainId !== null && (
        <span
          className={`hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium ring-1 md:inline-flex ${
            isKnownNetwork(wallet.chainId)
              ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/30 dark:text-emerald-300'
              : 'bg-amber-500/10 text-amber-700 ring-amber-500/30 dark:text-amber-300'
          }`}
          title={isKnownNetwork(wallet.chainId) ? 'Known network' : 'Unknown network — signing still works, but check your EIP-712 domain chainId'}
        >
          <span className={`h-2 w-2 rounded-full ${isKnownNetwork(wallet.chainId) ? 'bg-emerald-500 pulse-dot' : 'bg-amber-500'}`} />
          {wallet.networkName}
        </span>
      )}

      {/* Wallet button */}
      {wallet.isConnected && wallet.address ? (
        <div className="flex items-center gap-2">
          <button
            onClick={() => void wallet.refresh()}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
            title="Refresh wallet state"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <span className="hidden items-center gap-2 rounded-full bg-violet-500/10 px-3 py-1.5 font-mono text-sm font-semibold text-violet-700 ring-1 ring-violet-500/30 dark:text-violet-200 sm:inline-flex">
            <Wallet className="h-3.5 w-3.5" />
            {shortenAddress(wallet.address)}
          </span>
          <button
            onClick={wallet.disconnect}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
            title="Disconnect (clears this app's session — also disconnect in MetaMask to fully revoke)"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          onClick={() => void wallet.connect()}
          disabled={wallet.isConnecting}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-3 text-base font-semibold text-white shadow-lg shadow-violet-500/25 transition hover:opacity-90 disabled:opacity-50"
        >
          <Wallet className="h-4 w-4" />
          {wallet.isConnecting ? 'Connecting…' : 'Connect Wallet'}
        </button>
      )}

      {/* Theme toggle */}
      <button
        onClick={onToggleTheme}
        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5"
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>
    </header>
  );
}
