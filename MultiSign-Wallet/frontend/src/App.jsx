import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import CreateTransaction from './pages/CreateTransaction.jsx'
import Transactions from './pages/Transactions.jsx'
import TransactionDetails from './pages/TransactionDetails.jsx'
import Owners from './pages/Owners.jsx'
import { useWallet } from './hooks/useWallet.js'
import { useMultiSig } from './hooks/useMultiSig.js'

export default function App() {
  const wallet = useWallet()
  const multisig = useMultiSig(wallet)

  return (
    <Routes>
      <Route element={<Layout wallet={wallet} />}>
        <Route
          index
          element={<Dashboard wallet={wallet} multisig={multisig} />}
        />
        <Route
          path="create"
          element={<CreateTransaction wallet={wallet} multisig={multisig} />}
        />
        <Route
          path="transactions"
          element={<Transactions wallet={wallet} multisig={multisig} />}
        />
        <Route
          path="transactions/:nonce"
          element={<TransactionDetails wallet={wallet} multisig={multisig} />}
        />
        <Route
          path="owners"
          element={<Owners wallet={wallet} multisig={multisig} />}
        />
      </Route>
    </Routes>
  )
}
