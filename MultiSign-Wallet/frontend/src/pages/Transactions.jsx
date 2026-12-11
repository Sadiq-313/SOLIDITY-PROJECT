import { Link } from 'react-router-dom'

export default function Transactions({ multisig }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Transactions</h2>
        <p className="text-sm text-slate-400 mt-1">
          Saari proposals on-chain se parhi ja rahi hain — approvals local
          signatures se ginay ja rahe hain (verify contract karta hai).
        </p>
      </div>

      {multisig.transactions.length === 0 ? (
        <p className="text-sm text-slate-400">Abhi tak koi transaction nahi hai.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-navy-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-navy-800 text-slate-400">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Recipient</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Approvals</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {multisig.transactions.map((tx) => {
                const approvals = Math.min(tx.signatures.length, 2)
                return (
                  <tr
                    key={tx.nonce}
                    className="border-t border-navy-700 bg-navy-900 hover:bg-navy-800"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/transactions/${tx.nonce}`}
                        className="text-indigo-400 hover:underline"
                      >
                        #{tx.nonce}
                      </Link>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300">
                      {tx.recipient.slice(0, 10)}…{tx.recipient.slice(-4)}
                    </td>
                    <td className="px-4 py-3 text-white">{tx.amount} ETH</td>
                    <td className="px-4 py-3 text-slate-300">
                      {approvals}/2
                    </td>
                    <td className="px-4 py-3">
                      {tx.executed ? (
                        <span className="rounded-full bg-emerald-900 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                          Executed
                        </span>
                      ) : approvals >= 2 ? (
                        <span className="rounded-full bg-indigo-900 px-2.5 py-1 text-xs font-semibold text-indigo-300">
                          Ready to execute
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-900 px-2.5 py-1 text-xs font-semibold text-amber-300">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
