import { useCallback, useEffect, useState } from 'react'
import { ethers } from 'ethers'
import { SEPOLIA_CHAIN_ID } from '../config'

// MetaMask connect + Sepolia network + account/balance.
// Koi fake data nahi — sab kuch MetaMask aur chain se aata hai.
export function useWallet() {
  const [account, setAccount] = useState('')
  const [chainId, setChainId] = useState(null)
  const [balance, setBalance] = useState('0')
  const [error, setError] = useState('')
  const [connecting, setConnecting] = useState(false)

  const refresh = useCallback(async (address) => {
    if (!window.ethereum || !address) return
    try {
      const provider = new ethers.BrowserProvider(window.ethereum)
      const network = await provider.getNetwork()
      setChainId(Number(network.chainId))
      const bal = await provider.getBalance(address)
      setBalance(ethers.formatEther(bal))
    } catch (e) {
      setError(e.message || 'Balance load nahi hua')
    }
  }, [])

  const connect = useCallback(async () => {
    setError('')
    if (!window.ethereum) {
      setError('MetaMask install nahi hai. Pehle MetaMask install karo.')
      return
    }
    setConnecting(true)
    try {
      const provider = new ethers.BrowserProvider(window.ethereum)
      const accounts = await provider.send('eth_requestAccounts', [])
      const address = accounts[0]
      setAccount(address)
      await refresh(address)
      const network = await provider.getNetwork()
      if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
        await switchToSepolia()
      }
    } catch (e) {
      setError(e.message || 'Connect nahi ho saka')
    } finally {
      setConnecting(false)
    }
  }, [refresh])

  const switchToSepolia = useCallback(async () => {
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0xaa36a7' }], // 11155111
      })
    } catch (e) {
      // Sepolia add nahi hai to add karo (code 4902).
      if (e.code === 4902) {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: '0xaa36a7',
              chainName: 'Sepolia Testnet',
              nativeCurrency: { name: 'Sepolia ETH', symbol: 'ETH', decimals: 18 },
              rpcUrls: ['https://rpc.sepolia.org'],
              blockExplorerUrls: ['https://sepolia.etherscan.io'],
            },
          ],
        })
      } else {
        throw e
      }
    }
  }, [])

  useEffect(() => {
    if (!window.ethereum) return
    const onAccounts = (accs) => {
      setAccount(accs[0] || '')
      if (accs[0]) refresh(accs[0])
    }
    const onChain = () => window.location.reload()
    window.ethereum.on('accountsChanged', onAccounts)
    window.ethereum.on('chainChanged', onChain)
    return () => {
      window.ethereum.removeListener('accountsChanged', onAccounts)
      window.ethereum.removeListener('chainChanged', onChain)
    }
  }, [refresh])

  const getSigner = useCallback(async () => {
    const provider = new ethers.BrowserProvider(window.ethereum)
    return provider.getSigner()
  }, [])

  const getProvider = useCallback(() => {
    return new ethers.BrowserProvider(window.ethereum)
  }, [])

  return {
    account,
    chainId,
    balance,
    error,
    connecting,
    connect,
    switchToSepolia,
    getSigner,
    getProvider,
    refresh,
    isSepolia: chainId === SEPOLIA_CHAIN_ID,
  }
}
