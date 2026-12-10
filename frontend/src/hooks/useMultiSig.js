import { useCallback, useEffect, useState } from 'react'
import { ethers } from 'ethers'
import { getContract } from '../utils/contract'
import { signTransaction, recoverSigner } from '../utils/eip712'
import { CONTRACT_ADDRESS, OWNERS, REQUIRED_SIGNATURES } from '../config'

// Contract state + EIP-712 signing + execution.
// Signatures localStorage mein save hoti hain (har transaction ke nonce ke
// hisab se) taake doosra owner baad mein aakar sign kar sake. Verify hamesha
// contract on-chain karta hai — frontend count par bharosa nahi karta.
function sigKey(nonce) {
  return `multisig-sigs-${CONTRACT_ADDRESS}-${nonce}`
}

function loadSigs(nonce) {
  try {
    return JSON.parse(localStorage.getItem(sigKey(nonce)) || '[]')
  } catch {
    return []
  }
}

function saveSigs(nonce, sigs) {
  localStorage.setItem(sigKey(nonce), JSON.stringify(sigs))
}

export function useMultiSig(wallet) {
  const [walletBalance, setWalletBalance] = useState('0')
  const [owners, setOwners] = useState(OWNERS)
  const [proposalCount, setProposalCount] = useState(0)
  const [transactions, setTransactions] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!CONTRACT_ADDRESS || !window.ethereum) return
    setLoading(true)
    setError('')
    try {
      const provider = new ethers.BrowserProvider(window.ethereum)
      const contract = getContract(provider)
      const bal = await provider.getBalance(CONTRACT_ADDRESS)
      setWalletBalance(ethers.formatEther(bal))
      const onChainOwners = await contract.getOwners()
      setOwners([...onChainOwners])
      const count = Number(await contract.nonce())
      setProposalCount(count)
      const list = []
      for (let i = 0; i < count; i++) {
        const p = await contract.getProposal(i)
        const executed = await contract.executed(i)
        list.push({
          nonce: Number(p.nonce),
          recipient: p.recipient,
          amount: ethers.formatEther(p.amount),
          amountWei: p.amount,
          executed,
          signatures: loadSigs(i),
        })
      }
      setTransactions(list)
    } catch (e) {
      setError(e.message || 'Contract data load nahi hua')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const propose = useCallback(
    async (recipient, amountEth) => {
      setError('')
      setBusy(true)
      try {
        const signer = await wallet.getSigner()
        const contract = getContract(signer)
        const tx = await contract.proposeTransaction(
          recipient,
          ethers.parseEther(amountEth),
        )
        await tx.wait()
        await load()
      } catch (e) {
        setError(e.reason || e.message || 'Propose nahi ho saka')
        throw e
      } finally {
        setBusy(false)
      }
    },
    [wallet, load],
  )

  // Connected owner is transaction par EIP-712 sign karta hai.
  const sign = useCallback(
    async (tx) => {
      setError('')
      setBusy(true)
      try {
        const signer = await wallet.getSigner()
        const signature = await signTransaction(
          signer,
          wallet.chainId,
          CONTRACT_ADDRESS,
          { recipient: tx.recipient, amount: tx.amountWei, nonce: tx.nonce },
        )
        const signerAddress = await signer.getAddress()
        const existing = loadSigs(tx.nonce)
        if (
          existing.some(
            (s) => s.signer.toLowerCase() === signerAddress.toLowerCase(),
          )
        ) {
          throw new Error('Tum pehle hi sign kar chuke ho (duplicate).')
        }
        const updated = [...existing, { signer: signerAddress, signature }]
        saveSigs(tx.nonce, updated)
        await load()
        return updated
      } catch (e) {
        setError(e.reason || e.message || 'Sign nahi ho saka')
        throw e
      } finally {
        setBusy(false)
      }
    },
    [wallet, load],
  )

  // 2 unique valid signatures jama hone par execute.
  const execute = useCallback(
    async (tx) => {
      setError('')
      setBusy(true)
      try {
        const sigs = loadSigs(tx.nonce)
        if (sigs.length < REQUIRED_SIGNATURES) {
          throw new Error(
            `Execute ke liye ${REQUIRED_SIGNATURES} signatures chahiye (abhi ${sigs.length}).`,
          )
        }
        const signer = await wallet.getSigner()
        const contract = getContract(signer)
        const txData = {
          recipient: tx.recipient,
          amount: tx.amountWei,
          nonce: tx.nonce,
        }
        const txResponse = await contract.executeTransaction(
          txData,
          sigs.map((s) => s.signature),
        )
        await txResponse.wait()
        saveSigs(tx.nonce, [])
        await load()
      } catch (e) {
        setError(e.reason || e.message || 'Execute nahi ho saka')
        throw e
      } finally {
        setBusy(false)
      }
    },
    [wallet, load],
  )

  // Har owner ki signing status (stored signatures se recover karke).
  const getSigningStatus = useCallback(
    (tx) => {
      const sigs = loadSigs(tx.nonce)
      return owners.map((owner) => {
        const found = sigs.find((s) => {
          try {
            const recovered = recoverSigner(
              wallet.chainId || 11155111,
              CONTRACT_ADDRESS,
              { recipient: tx.recipient, amount: tx.amountWei, nonce: tx.nonce },
              s.signature,
            )
            return (
              recovered.toLowerCase() === owner.toLowerCase() &&
              s.signer.toLowerCase() === owner.toLowerCase()
            )
          } catch {
            return false
          }
        })
        return { owner, signed: Boolean(found) }
      })
    },
    [owners, wallet.chainId],
  )

  return {
    walletBalance,
    owners,
    proposalCount,
    transactions,
    loading,
    error,
    busy,
    load,
    propose,
    sign,
    execute,
    getSigningStatus,
    deployed: Boolean(CONTRACT_ADDRESS),
  }
}
