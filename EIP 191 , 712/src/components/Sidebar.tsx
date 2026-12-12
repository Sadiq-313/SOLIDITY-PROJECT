import {
  LayoutDashboard,
  PenLine,
  Braces,
  ShieldCheck,
  FlaskConical,
  History,
  BookOpen,
  ChevronsLeft,
  ChevronsRight,
  Fingerprint,
} from 'lucide-react';
import type { PageId } from '../types/signature';

export interface NavItem {
  id: PageId;
  label: string;
  icon: typeof LayoutDashboard;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, description: 'Overview & quick actions' },
  { id: 'eip191', label: 'EIP-191 Signer', icon: PenLine, description: 'Personal message signing' },
  { id: 'eip712', label: 'EIP-712 Signer', icon: Braces, description: 'Typed structured data' },
  { id: 'verifier', label: 'Signature Verifier', icon: ShieldCheck, description: 'Verify any signature' },
  { id: 'lab', label: 'Testing Lab', icon: FlaskConical, description: '8 cryptographic tests' },
  { id: 'history', label: 'Signature History', icon: History, description: 'Local signing records' },
  { id: 'docs', label: 'Documentation', icon: BookOpen, description: 'Learn EIP-191 & EIP-712' },
];

interface SidebarProps {
  page: PageId;
  onNavigate: (page: PageId) => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({ page, onNavigate, collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }: SidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          aria-label="Close sidebar"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white shadow-xl shadow-slate-900/5 backdrop-blur transition-all duration-300 dark:border-white/10 dark:bg-charcoal-900/95 dark:shadow-none ${
          collapsed ? 'w-[72px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
      >
        <div className="flex items-center gap-3 px-4 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 shadow-lg shadow-violet-500/30">
            <Fingerprint className="h-5 w-5 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-900 dark:text-white">Dual Signature</p>
              <p className="truncate text-sm text-slate-500 dark:text-slate-400">Verification Studio</p>
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-base transition-all ${
                  active
                    ? 'bg-gradient-to-r from-violet-500/20 to-blue-500/20 text-violet-700 dark:text-violet-200 ring-1 ring-violet-500/40'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white'
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-violet-600 dark:text-violet-300' : ''}`} />
                {!collapsed && (
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.label}</span>
                    <span className="block truncate text-sm opacity-70">{item.description}</span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-white/10">
          {!collapsed && (
            <div className="mb-3 rounded-xl bg-violet-500/10 p-4 text-sm leading-relaxed text-slate-500 dark:text-slate-400 ring-1 ring-violet-500/20">
              <span className="font-semibold text-violet-600 dark:text-violet-300">Off-chain signatures.</span>
              <br />
              Signing is not a transaction — no gas, nothing is sent on-chain.
            </div>
          )}
          <button
            onClick={onToggleCollapsed}
            className="hidden w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/5 lg:flex"
          >
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>
    </>
  );
}
