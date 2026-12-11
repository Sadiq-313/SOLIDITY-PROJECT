import { Link } from 'react-router-dom'

function Card({ title, value, sub }) {
  return (
    <div className="rounded-2xl bg-navy-800 border border-navy-700 p-5">
      <p className="text-xs uppercase tracking-wide text-slate-400">{title}</p>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-400">{sub}</p>}
    </div>
  )
}

function Progress({ count }) {
  const pct = Math.min(count, 2) * 50
  const label =
    count === 0
      ? 'Waiting for approvals'
      : count === 1
        ? 'One approval received'
        : 'Ready to execute'
  return (
    <div>
      <div className="flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span>{Math.min(count, 2)}/2</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-navy-700">
        <div
          className="h-2 rounded-full bg-indigo-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export default function Dashboard({ wallet, multisig }) {
  const pending = multisig.transactions.filter((t) => !t.executed)
  const executed = multisig.transactions.filter((t) => t.executed)
  const isOwner =
    wallet.account &&
    multisig.owners.some(
      (o) => o.toLowerCase() === wallet.account.toLowerCase(),
    )

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Dashboard</h2>
        <p className="text-sm text-slate-400 mt-1">
          2-of-3 MultiSig Wallet — har transaction ke liye 2 owners ki EIP-712
          signatures zaroori hain.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          title="Wallet Balance"
          value={`${multisig.walletBalance} ETH`}
          sub="Sepolia ETH (on-chain)"
        />
        <Card
          title="Connected Address"
          value={
            wallet.account
              ? `${wallet.account.slice(0, 6)}...${wallet.account.slice(-4)}`
              : 'Not connected'
          }
          sub={isOwner ? 'Authorized owner' : 'Not an owner'}
        />
        <Card title="Total Owners" value="3" sub="Required: 2 signatures" />
        <Card
          title="Transactions"
          value={`${pending.length} pending / ${executed.length} executed`}
          sub={`${multisig.proposalCount} total proposals`}
        />
      </div>

      {multisig.loading && (
        <p className="text-sm text-slate-400">Loading on-chain data…</p>
      )}
      {multisig.error && (
        <p className="text-sm text-red-300">{multisig.error}</p>
      )}

      <div className="rounded-2xl bg-navy-800 border border-navy-700 p-5">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-white">Pending Transactions</h3>
          <Link to="/create" className="text-sm text-indigo-400 hover:underline">
            + New Transaction
          </Link>
        </div>
        {pending.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">
            Koi pending transaction nahi hai.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {pending.map((tx) => (
              <Link
                key={tx.nonce}
                to={`/transactions/${tx.nonce}`}
                className="block rounded-xl bg-navy-900 border border-navy-700 p-4 hover:border-indigo-500"
              >
                <div className="flex justify-between text-sm">
                  <span className="text-white font-medium">
                    #{tx.nonce} → {tx.recipient.slice(0, 10)}…
                    {tx.recipient.slice(-4)}
                  </span>
                  <span className="text-indigo-300 font-semibold">
                    {tx.amount} ETH
                  </span>
                </div>
                <div className="mt-3">
                  <Progress count={tx.signatures.length} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-navy-800 border border-navy-700 p-5">
        <h3 className="font-semibold text-white">Executed Transactions</h3>
        {executed.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">
            Abhi tak koi transaction execute nahi hui.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {executed.map((tx) => (
              <li key={tx.nonce} className="flex justify-between text-slate-300">
                <span>
                  #{tx.nonce} → {tx.recipient.slice(0, 10)}…
                  {tx.recipient.slice(-4)}
                </span>
                <span className="text-emerald-400 font-medium">
                  {tx.amount} ETH • Executed
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
