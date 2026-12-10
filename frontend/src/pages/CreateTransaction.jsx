import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ethers } from 'ethers'

export default function CreateTransaction({ wallet, multisig }) {
  const [recipient, setRecipient] = useState('')
  const [amount, setAmount] = useState('')
  const [message, setMessage] = useState('')
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    setMessage('')
    if (!wallet.account) {
      setMessage('Pehle MetaMask connect karo.')
      return
    }
    if (!ethers.isAddress(recipient)) {
      setMessage('Recipient ka address ghalat hai.')
      return
    }
    if (!amount || Number(amount) <= 0) {
      setMessage('Amount 0 se zyada honi chahiye.')
      return
    }
    try {
      await multisig.propose(recipient, amount)
      setMessage('Transaction propose ho gayi. Ab 2 owners sign karenge.')
      setRecipient('')
      setAmount('')
      setTimeout(() => navigate('/transactions'), 1200)
    } catch {
      setMessage(multisig.error || 'Propose nahi ho saka.')
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Create Transaction</h2>
        <p className="text-sm text-slate-400 mt-1">
          Transaction propose karo (on-chain, gas lagti hai). Execute tab hogi
          jab 2 owners EIP-712 sign kar dein.
        </p>
      </div>

      <form
        onSubmit={submit}
        className="rounded-2xl bg-navy-800 border border-navy-700 p-6 space-y-4"
      >
        <div>
          <label className="text-sm text-slate-300">Recipient address</label>
          <input
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="0x..."
            className="mt-1 w-full rounded-lg bg-navy-900 border border-navy-700 px-3 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <div>
          <label className="text-sm text-slate-300">ETH amount</label>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.1"
            type="number"
            step="any"
            min="0"
            className="mt-1 w-full rounded-lg bg-navy-900 border border-navy-700 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <p className="mt-1 text-xs text-slate-500">
            Wallet balance: {multisig.walletBalance} ETH
          </p>
        </div>
        <button
          type="submit"
          disabled={multisig.busy}
          className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {multisig.busy ? 'Proposing…' : 'Create Transaction'}
        </button>
        {message && <p className="text-sm text-slate-300">{message}</p>}
        {multisig.error && (
          <p className="text-sm text-red-300">{multisig.error}</p>
        )}
      </form>
    </div>
  )
}
