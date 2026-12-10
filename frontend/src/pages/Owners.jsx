export default function Owners({ wallet, multisig }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Owners</h2>
        <p className="text-sm text-slate-400 mt-1">
          3 authorized owners — har transaction ke liye in mein se kisi 2 ki
          signatures chahiye.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {multisig.owners.map((owner, i) => {
          const connected =
            wallet.account &&
            wallet.account.toLowerCase() === owner.toLowerCase()
          return (
            <div
              key={owner}
              className="rounded-2xl bg-navy-800 border border-navy-700 p-5"
            >
              <p className="text-xs uppercase tracking-wide text-slate-400">
                Owner {i + 1}
              </p>
              <p className="mt-2 break-all font-mono text-sm text-white">
                {owner}
              </p>
              <div className="mt-4 flex gap-2">
                <span className="rounded-full bg-emerald-900 px-2.5 py-1 text-xs font-semibold text-emerald-300">
                  Authorized
                </span>
                {connected && (
                  <span className="rounded-full bg-indigo-900 px-2.5 py-1 text-xs font-semibold text-indigo-300">
                    Connected (you)
                  </span>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {multisig.owners.length < 3 && (
        <p className="text-sm text-amber-300">
          Teesra owner abhi set nahi hai (placeholder). Deploy se pehle
          VITE_OWNER_3 / OWNER_3 mein asal address likho.
        </p>
      )}
      {!wallet.account && (
        <p className="text-sm text-slate-400">
          MetaMask connect karo taake dekho tum owner ho ya nahi.
        </p>
      )}
    </div>
  )
}
