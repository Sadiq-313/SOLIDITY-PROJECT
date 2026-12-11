import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'

function StatusBadge({ signed }) {
  return signed ? (
    <span className="rounded-full bg-emerald-900 px-2.5 py-1 text-xs font-semibold text-emerald-300">
      Signed
    </span>
  ) : (
    <span className="rounded-full bg-navy-700 px-2.5 py-1 text-xs font-semibold text-slate-400">
      Not signed
    </span>
  )
}

export default function TransactionDetails({ wallet, multisig }) {
  const { nonce } = useParams()
  const [message, setMessage] = useState('')
  const tx = multisig.transactions.find((t) => t.nonce === Number(nonce))

  if (!tx) {
    return (
      <div>
        <p className="text-slate-400">Transaction #{nonce} nahi mili.</p>
        <Link to="/transactions" className="text-indigo-400 hover:underline">
          ← Back to Transactions
        </Link>
      </div>
    )
  }

  const statuses = multisig.getSigningStatus(tx)
  const approvals = statuses.filter((s) => s.signed).length
  const ready = approvals >= 2 && !tx.executed
  const isOwner =
    wallet.account &&
    multisig.owners.some(
      (o) => o.toLowerCase() === wallet.account.toLowerCase(),
    )
  const alreadySigned =
    wallet.account &&
    statuses.some(
      (s) =>
        s.signed && s.owner.toLowerCase() === wallet.account.toLowerCase(),
    )

  const onSign = async () => {
    setMessage('')
    try {
      await multisig.sign(tx)
      setMessage('Sign ho gaya. Doosre owner ke sign ka intezar hai.')
    } catch {
      setMessage(multisig.error || 'Sign nahi ho saka.')
    }
  }

  const onExecute = async () => {
    setMessage('')
    try {
      await multisig.execute(tx)
      setMessage('Transaction execute ho gayi — ETH bhej diya gaya.')
    } catch {
      setMessage(multisig.error || 'Execute nahi ho saka.')
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link to="/transactions" className="text-sm text-indigo-400 hover:underline">
          ← Back to Transactions
        </Link>
        <h2 className="mt-2 text-2xl font-bold text-white">
          Transaction #{tx.nonce}
        </h2>
      </div>

      <div className="rounded-2xl bg-navy-800 border border-navy-700 p-6 space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-400">Recipient</span>
          <span className="font-mono text-white">{tx.recipient}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Amount</span>
          <span className="text-white font-semibold">{tx.amount} ETH</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Nonce</span>
          <span className="text-white">{tx.nonce}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-400">Status</span>
          <span className={tx.executed ? 'text-emerald-400' : 'text-amber-300'}>
            {tx.executed ? 'Executed' : 'Pending'}
          </span>
        </div>
        <div className="pt-2">
          <div className="flex justify-between text-xs text-slate-400">
            <span>
              {approvals === 0
                ? 'Waiting for approvals'
                : approvals === 1
                  ? 'One approval received'
                  : 'Ready to execute'}
            </span>
            <span>{Math.min(approvals, 2)}/2</span>
          </div>
          <div className="mt-2 h-2 rounded-full bg-navy-700">
            <div
              className="h-2 rounded-full bg-indigo-500"
              style={{ width: `${Math.min(approvals, 2) * 50}%` }}
            />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-navy-800 border border-navy-700 p-6">
        <h3 className="font-semibold text-white">Owner Signatures</h3>
        <ul className="mt-4 space-y-3">
          {statuses.map((s, i) => (
            <li key={s.owner} className="flex items-center justify-between text-sm">
              <span className="font-mono text-slate-300">
                Owner {i + 1}: {s.owner.slice(0, 10)}…{s.owner.slice(-4)}
                {wallet.account &&
                  s.owner.toLowerCase() === wallet.account.toLowerCase() && (
                    <span className="ml-2 text-indigo-400">(you)</span>
                  )}
              </span>
              <StatusBadge signed={s.signed} />
            </li>
          ))}
        </ul>
      </div>

      {!tx.executed && (
        <div className="flex gap-3">
          <button
            onClick={onSign}
            disabled={multisig.busy || !isOwner || alreadySigned}
            className="flex-1 rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {alreadySigned ? 'You already signed' : 'Sign Transaction'}
          </button>
          <button
            onClick={onExecute}
            disabled={multisig.busy || !ready || !isOwner}
            className="flex-1 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Execute Transaction
          </button>
        </div>
      )}
      {!isOwner && wallet.account && (
        <p className="text-sm text-amber-300">
          Tumhara connected account owner nahi hai — sign ya execute nahi kar
          sakte.
        </p>
      )}
      {message && <p className="text-sm text-slate-300">{message}</p>}
      {multisig.error && (
        <p className="text-sm text-red-300">{multisig.error}</p>
      )}
    </div>
  )
}
