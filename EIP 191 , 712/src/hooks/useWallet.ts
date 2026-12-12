import { useCallback, useEffect, useRef, useState } from 'react';
import { ethers } from 'ethers';
import type { WalletState } from '../types/signature';
import {
  connectWallet as connectWalletService,
  getConnectedAccount,
  getEthereum,
  hasWallet,
  friendlyWalletError,
} from '../services/wallet';
import { networkNameFor } from '../utils/formatting';

export interface UseWalletReturn extends WalletState {
  connect: () => Promise<void>;
  disconnect: () => void;
  refresh: () => Promise<void>;
}

export function useWallet(): UseWalletReturn {
  const [state, setState] = useState<WalletState>({
    address: null,
    chainId: null,
    networkName: null,
    isConnected: false,
    isConnecting: false,
    error: null,
    hasWallet: hasWallet(),
  });

  const mountedRef = useRef(true);

  const refresh = useCallback(async () => {
    const account = await getConnectedAccount();
    if (!mountedRef.current) return;
    if (account) {
      setState((s) => ({
        ...s,
        address: account.address,
        chainId: account.chainId,
        networkName: networkNameFor(account.chainId),
        isConnected: true,
        error: null,
        hasWallet: true,
      }));
    } else {
      setState((s) => ({ ...s, address: null, chainId: null, networkName: null, isConnected: false }));
    }
  }, []);

  // IMPORTANT: the wallet is NEVER connected automatically. Nothing here
  // calls eth_accounts / getConnectedAccount on mount — the wallet stays
  // disconnected until the user explicitly clicks a Connect button, which
  // calls connect(). The listeners below only react to changes the user
  // makes in MetaMask itself; they do not initiate a connection.
  useEffect(() => {
    mountedRef.current = true;

    const eth = getEthereum();
    if (!eth?.on) return;

    const handleAccountsChanged = (...args: unknown[]) => {
      const accounts = args[0] as string[] | undefined;
      if (!accounts || accounts.length === 0) {
        setState((s) => ({ ...s, address: null, isConnected: false, error: null }));
      } else {
        try {
          setState((s) => ({ ...s, address: ethers.getAddress(accounts[0]), isConnected: true, error: null }));
        } catch {
          setState((s) => ({ ...s, address: accounts[0], isConnected: true, error: null }));
        }
      }
    };

    const handleChainChanged = (...args: unknown[]) => {
      const chainIdHex = args[0] as string;
      const chainId = parseInt(chainIdHex, 16);
      setState((s) => ({ ...s, chainId, networkName: networkNameFor(chainId) }));
    };

    eth.on('accountsChanged', handleAccountsChanged);
    eth.on('chainChanged', handleChainChanged);
    return () => {
      mountedRef.current = false;
      eth.removeListener?.('accountsChanged', handleAccountsChanged);
      eth.removeListener?.('chainChanged', handleChainChanged);
    };
  }, []);

  const connect = useCallback(async () => {
    setState((s) => ({ ...s, isConnecting: true, error: null }));
    try {
      const { address, chainId } = await connectWalletService();
      if (!mountedRef.current) return;
      setState((s) => ({
        ...s,
        address,
        chainId,
        networkName: networkNameFor(chainId),
        isConnected: true,
        isConnecting: false,
        error: null,
        hasWallet: true,
      }));
    } catch (e) {
      if (!mountedRef.current) return;
      setState((s) => ({ ...s, isConnecting: false, error: friendlyWalletError(e), hasWallet: hasWallet() }));
    }
  }, []);

  const disconnect = useCallback(() => {
    // MetaMask has no programmatic disconnect: the user disconnects from the
    // MetaMask UI. We clear the app-side session state only.
    setState((s) => ({ ...s, address: null, chainId: null, networkName: null, isConnected: false, error: null }));
  }, []);

  return { ...state, connect, disconnect, refresh };
}
