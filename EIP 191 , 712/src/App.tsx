import { useEffect, useState } from 'react';
import { useWallet } from './hooks/useWallet';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Dashboard from './pages/Dashboard';
import EIP191 from './pages/EIP191';
import EIP712 from './pages/EIP712';
import Verifier from './pages/Verifier';
import TestingLab from './pages/TestingLab';
import History from './pages/History';
import Documentation from './pages/Documentation';
import type { PageId } from './types/signature';
import { NAV_ITEMS } from './components/Sidebar';
import { loadTheme, saveTheme } from './utils/storage';

const PAGE_TITLES: Record<PageId, string> = {
  dashboard: 'Dashboard',
  eip191: 'EIP-191 Signer',
  eip712: 'EIP-712 Signer',
  verifier: 'Signature Verifier',
  lab: 'Testing Laboratory',
  history: 'Signature History',
  docs: 'Documentation',
};

export default function App() {
  const wallet = useWallet();
  const [page, setPage] = useState<PageId>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
    saveTheme(theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <div className="min-h-screen bg-paper bg-gradient-to-b from-white via-slate-50 to-indigo-50/60 text-slate-900 dark:bg-charcoal-950 dark:bg-none dark:text-slate-100">
      <Sidebar
        page={page}
        onNavigate={setPage}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className={`transition-all duration-300 ${collapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        <Navbar
          wallet={wallet}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenSidebar={() => setMobileOpen(true)}
          pageTitle={PAGE_TITLES[page]}
        />
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8">
          <div key={page} className="animate-fade-in">
            {page === 'dashboard' && <Dashboard wallet={wallet} onNavigate={setPage} />}
            {page === 'eip191' && <EIP191 wallet={wallet} />}
            {page === 'eip712' && <EIP712 wallet={wallet} />}
            {page === 'verifier' && <Verifier />}
            {page === 'lab' && <TestingLab />}
            {page === 'history' && <History />}
            {page === 'docs' && <Documentation />}
          </div>
          <footer className="mt-10 border-t border-slate-200 pt-4 pb-2 text-center text-sm text-slate-500 dark:border-slate-200 dark:text-slate-400">
            Dual Signature Verification Studio · EIP-191 &amp; EIP-712 · Signatures are off-chain proofs — they are
            not transactions and cost no gas. · Never share your private key or seed phrase. ·{' '}
            {NAV_ITEMS.length} sections · Built with React, Vite, TypeScript, Tailwind CSS &amp; ethers.js v6.
          </footer>
        </main>
      </div>
    </div>
  );
}
