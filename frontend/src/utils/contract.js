import { ethers } from 'ethers'
import abi from '../abi/MultiSigWallet.json'
import { CONTRACT_ADDRESS } from '../config'

export function getContract(signerOrProvider) {
  if (!CONTRACT_ADDRESS) {
    throw new Error(
      'Contract address set nahi hai. Deploy ke baad VITE_CONTRACT_ADDRESS set karo.',
    )
  }
  return new ethers.Contract(CONTRACT_ADDRESS, abi, signerOrProvider)
}

export function getReadContract(provider) {
  return getContract(provider)
}
