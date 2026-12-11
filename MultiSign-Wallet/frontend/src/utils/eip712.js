import { ethers } from 'ethers'

// EIP-712 typed data — contract ke TRANSACTION_TYPEHASH se match karta hai:
// keccak256("Transaction(address recipient,uint256 amount,uint256 nonce)")
export const TX_TYPES = {
  Transaction: [
    { name: 'recipient', type: 'address' },
    { name: 'amount', type: 'uint256' },
    { name: 'nonce', type: 'uint256' },
  ],
}

export function getDomain(chainId, verifyingContract) {
  return {
    name: 'MultiSigWallet',
    version: '1',
    chainId: Number(chainId),
    verifyingContract,
  }
}

/// Owner MetaMask se is transaction par EIP-712 signature karta hai.
/// Signature mein recipient, amount, nonce, chainId aur contract address
/// bandhe hote hain — kisi aur transaction ya chain par use nahi ho sakti.
export async function signTransaction(signer, chainId, contractAddress, tx) {
  const domain = getDomain(chainId, contractAddress)
  const value = {
    recipient: tx.recipient,
    amount: tx.amount,
    nonce: Number(tx.nonce),
  }
  return signer.signTypedData(domain, TX_TYPES, value)
}

/// Kisi signature se signer ka address nikalo (frontend display ke liye;
/// asal verify hamesha contract on-chain karta hai).
export function recoverSigner(chainId, contractAddress, tx, signature) {
  const domain = getDomain(chainId, contractAddress)
  const value = {
    recipient: tx.recipient,
    amount: tx.amount,
    nonce: Number(tx.nonce),
  }
  return ethers.verifyTypedData(domain, TX_TYPES, value, signature)
}
