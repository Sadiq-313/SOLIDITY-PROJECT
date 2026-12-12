import { ethers } from 'ethers';
import { networkNameFor } from '../utils/formatting';

export interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
  isMetaMask?: boolean;
}

export function getEthereum(): EthereumProvider | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { ethereum?: EthereumProvider };
  return w.ethereum ?? null;
}

export function hasWallet(): boolean {
  return getEthereum() !== null;
}

export function isMetaMask(): boolean {
  const eth = getEthereum();
  return Boolean(eth?.isMetaMask);
}

export async function connectWallet(): Promise<{ address: string; chainId: number }> {
  const eth = getEthereum();
  if (!eth) {
    throw new Error(
      'No Ethereum wallet detected. Install MetaMask (https://metamask.io) and refresh the page.',
    );
  }
  const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
  if (!accounts || accounts.length === 0) {
    throw new Error('No account was selected. Please select an account in MetaMask and try again.');
  }
  const chainIdHex = (await eth.request({ method: 'eth_chainId' })) as string;
  const chainId = parseInt(chainIdHex, 16);
  return { address: ethers.getAddress(accounts[0]), chainId };
}

/** Check for an already-connected account without prompting the user. */
export async function getConnectedAccount(): Promise<{ address: string; chainId: number } | null> {
  const eth = getEthereum();
  if (!eth) return null;
  try {
    const accounts = (await eth.request({ method: 'eth_accounts' })) as string[];
    if (!accounts || accounts.length === 0) return null;
    const chainIdHex = (await eth.request({ method: 'eth_chainId' })) as string;
    return { address: ethers.getAddress(accounts[0]), chainId: parseInt(chainIdHex, 16) };
  } catch {
    return null;
  }
}

export function getBrowserProvider(): ethers.BrowserProvider {
  const eth = getEthereum();
  if (!eth) throw new Error('No Ethereum wallet detected. Install MetaMask first.');
  return new ethers.BrowserProvider(eth as unknown as ethers.Eip1193Provider);
}

export async function getSigner(): Promise<ethers.JsonRpcSigner> {
  const provider = getBrowserProvider();
  return provider.getSigner();
}

export function getNetworkName(chainId: number | null): string {
  return networkNameFor(chainId);
}

/** Map a wallet / provider error to a clear, user-facing message. */
export function friendlyWalletError(error: unknown): string {
  if (error && typeof error === 'object') {
    const e = error as { code?: number | string; message?: string; reason?: string };
    if (e.code === 4001 || e.code === 'ACTION_REJECTED') {
      return 'Request rejected in MetaMask. No signature was created — you can try again whenever you are ready.';
    }
    if (e.code === -32002) {
      return 'A MetaMask request is already pending. Please open MetaMask and respond to it, then try again.';
    }
    if (e.message) {
      // ethers v6 wraps the provider message; keep it short.
      const msg = e.message.length > 220 ? `${e.message.slice(0, 220)}…` : e.message;
      return msg;
    }
    if (e.reason) return e.reason;
  }
  if (error instanceof Error) return error.message;
  return 'An unknown wallet error occurred.';
}
