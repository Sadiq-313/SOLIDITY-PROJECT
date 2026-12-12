import { ethers } from 'ethers';
import type { SignatureStandard, VerificationResult } from '../types/signature';
import { isValidAddress, isValidSignatureFormat } from '../utils/validation';

/**
 * Unified verification. A signature is VALID only when BOTH hold:
 *   1. cryptographic recovery succeeds, and
 *   2. the recovered address equals the expected signer (case-insensitive).
 * A well-formed hex string alone is NEVER enough.
 */

export function verifyEIP191(
  message: string,
  signature: string,
  expectedAddress: string,
): VerificationResult {
  const base: Omit<VerificationResult, 'recoveredAddress' | 'isValid' | 'error' | 'explanation'> = {
    standard: 'EIP-191',
    expectedAddress: null,
  };
  if (!isValidAddress(expectedAddress)) {
    return {
      ...base,
      recoveredAddress: null,
      isValid: false,
      error: 'Expected signer is not a valid Ethereum address.',
      explanation: 'Enter a valid 0x address as the expected signer before verifying.',
    };
  }
  if (!isValidSignatureFormat(signature)) {
    return {
      ...base,
      expectedAddress: ethers.getAddress(expectedAddress),
      recoveredAddress: null,
      isValid: false,
      error: 'Signature format is invalid. A signature must be 0x followed by 130 hex characters (65 bytes).',
      explanation: 'The signature could not even be parsed, so no signer could be recovered.',
    };
  }
  try {
    const recovered = ethers.verifyMessage(message, signature);
    const expected = ethers.getAddress(expectedAddress);
    const match = recovered.toLowerCase() === expected.toLowerCase();
    return {
      standard: 'EIP-191',
      expectedAddress: expected,
      recoveredAddress: recovered,
      isValid: match,
      error: null,
      explanation: match
        ? 'Cryptographic recovery succeeded and the recovered address matches the expected signer. The message was signed by the expected wallet.'
        : 'Recovery succeeded, but the recovered address does NOT match the expected signer. Either the message was changed after signing, the signature belongs to a different message, or a different wallet signed it.',
    };
  } catch (e) {
    return {
      standard: 'EIP-191',
      expectedAddress: ethers.getAddress(expectedAddress),
      recoveredAddress: null,
      isValid: false,
      error: e instanceof Error ? e.message : 'Signature recovery failed.',
      explanation: 'The signature could not be recovered — it is malformed or incompatible with this message.',
    };
  }
}

export function verifyEIP712(
  domain: ethers.TypedDataDomain,
  types: Record<string, { name: string; type: string }[]>,
  value: Record<string, unknown>,
  signature: string,
  expectedAddress: string,
): VerificationResult {
  if (!isValidAddress(expectedAddress)) {
    return {
      standard: 'EIP-712',
      expectedAddress: null,
      recoveredAddress: null,
      isValid: false,
      error: 'Expected signer is not a valid Ethereum address.',
      explanation: 'Enter a valid 0x address as the expected signer before verifying.',
    };
  }
  if (!isValidSignatureFormat(signature)) {
    return {
      standard: 'EIP-712',
      expectedAddress: ethers.getAddress(expectedAddress),
      recoveredAddress: null,
      isValid: false,
      error: 'Signature format is invalid. A signature must be 0x followed by 130 hex characters (65 bytes).',
      explanation: 'The signature could not even be parsed, so no signer could be recovered.',
    };
  }
  try {
    const recovered = ethers.verifyTypedData(domain, types, value, signature);
    const expected = ethers.getAddress(expectedAddress);
    const match = recovered.toLowerCase() === expected.toLowerCase();
    return {
      standard: 'EIP-712',
      expectedAddress: expected,
      recoveredAddress: recovered,
      isValid: match,
      error: null,
      explanation: match
        ? 'Cryptographic recovery succeeded and the recovered address matches the expected signer. The typed data was signed by the expected wallet with this exact domain, types, and message.'
        : 'Recovery succeeded, but the recovered address does NOT match the expected signer. The domain, types, or message was changed after signing, or a different wallet signed it.',
    };
  } catch (e) {
    return {
      standard: 'EIP-712',
      expectedAddress: ethers.getAddress(expectedAddress),
      recoveredAddress: null,
      isValid: false,
      error: e instanceof Error ? e.message : 'Signature recovery failed.',
      explanation:
        'The signature could not be recovered against this typed data. This commonly happens when the domain, types, or message do not exactly match what was signed — or when a signature from a different standard (e.g. EIP-191) is submitted here.',
    };
  }
}

export function addressesMatch(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  return a.toLowerCase() === b.toLowerCase();
}

export function standardLabel(standard: SignatureStandard): string {
  return standard === 'EIP-191' ? 'EIP-191 · Personal Message' : 'EIP-712 · Typed Data';
}
