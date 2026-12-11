import { Link, Outlet, useLocation } from 'react-router-dom'
import { CONTRACT_ADDRESS } from '../config'

const NAV = [
  { to: '/', label: 'Dashboard' },
  { to: '/create', label: 'Create Transaction' },
  { to: '/transactions', label: 'Transactions' },
  { to: '/owners', label: 'Owners' },
]

function short(addr) {
  if (!addr) return '—'
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`
}

export default function Layout({ wallet }) {
  const { pathname } = useLocation()
  return (
    <div className="min-h-screen bg-navy-900 flex">
      <aside className="w-64 shrink-0 bg-navy-950 border-r border-navy-700 p-5 hidden md:flex md:flex-col">
        <h1 className="text-xl font-bold text-white">
          MultiSig <span className="text-indigo-400">Wallet</span>
        </h1>
        <p className="text-xs text-slate-400 mt-1">2-of-3 • EIP-712 • Sepolia</p>
        <nav className="mt-8 space-y-2">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`block rounded-lg px-4 py-2.5 text-sm font-medium ${
                pathname === item.to
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-navy-800'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto text-xs text-slate-500">
          <p>Required signatures: 2 of 3</p>
          <p className="mt-1 break-all">
            Contract: {CONTRACT_ADDRESS ? short(CONTRACT_ADDRESS) : 'not deployed'}
          </p>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between gap-3 border-b border-navy-700 bg-navy-950 px-5 py-4">
          <div className="md:hidden font-bold text-white">
            MultiSig <span className="text-indigo-400">Wallet</span>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            {wallet.chainId && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  wallet.isSepolia
                    ? 'bg-emerald-900 text-emerald-300'
                    : 'bg-amber-900 text-amber-300'
                }`}
              >
                {wallet.isSepolia ? 'Sepolia' : `Chain ${wallet.chainId}`}
              </span>
            )}
            {wallet.account ? (
              <span className="rounded-full bg-navy-800 px-3 py-1.5 text-xs font-mono text-indigo-300">
                {short(wallet.account)}
              </span>
            ) : (
              <button
                onClick={wallet.connect}
                disabled={wallet.connecting}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {wallet.connecting ? 'Connecting…' : 'Connect MetaMask'}
              </button>
            )}
          </div>
        </header>

        {!CONTRACT_ADDRESS && (
          <div className="bg-amber-900/60 border-b border-amber-700 px-5 py-3 text-sm text-amber-200">
            Contract abhi deploy nahi hua — pehle Sepolia par deploy karo aur
            <span className="font-mono"> VITE_CONTRACT_ADDRESS </span>
            set karo (README dekho). Koi fake data nahi dikhaya ja raha.
          </div>
        )}
        {wallet.error && (
          <div className="bg-red-900/60 border-b border-red-700 px-5 py-3 text-sm text-red-200">
            {wallet.error}
          </div>
        )}

        <main className="flex-1 p-5 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
