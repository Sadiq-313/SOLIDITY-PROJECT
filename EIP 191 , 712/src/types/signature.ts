export type SignatureStandard = 'EIP-191' | 'EIP-712';

export type VerificationStatus = 'VALID' | 'INVALID' | 'PENDING' | 'ERROR';

export interface HistoryRecord {
  id: string;
  standard: SignatureStandard;
  summary: string;
  message: string;
  signature: string;
  walletAddress: string;
  timestamp: number;
  status: VerificationStatus;
  /** Extra structured data for EIP-712 records (JSON string) so they can be re-verified. */
  typedDataJson?: string;
}

export interface TypedField {
  name: string;
  type: string;
}

export type TypedDataTypes = Record<string, TypedField[]>;

export interface EIP712DomainInput {
  name: string;
  version: string;
  chainId: number;
  verifyingContract?: string;
}

export interface VerificationResult {
  standard: SignatureStandard;
  recoveredAddress: string | null;
  expectedAddress: string | null;
  isValid: boolean;
  error: string | null;
  /** Human-readable explanation of the outcome. */
  explanation: string;
}

export interface WalletState {
  address: string | null;
  chainId: number | null;
  networkName: string | null;
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  hasWallet: boolean;
}

export type PageId =
  | 'dashboard'
  | 'eip191'
  | 'eip712'
  | 'verifier'
  | 'lab'
  | 'history'
  | 'docs';

export const SUPPORTED_SOLIDITY_TYPES = [
  'string',
  'bool',
  'address',
  'uint8',
  'uint16',
  'uint32',
  'uint256',
  'int256',
  'bytes32',
] as const;

export type SupportedSolidityType = (typeof SUPPORTED_SOLIDITY_TYPES)[number];
