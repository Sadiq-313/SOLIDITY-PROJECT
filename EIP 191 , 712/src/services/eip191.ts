import { ethers } from 'ethers';

/**
 * EIP-191 — personal-message signing.
 *
 * This module implements the PERSONAL-MESSAGE variant of EIP-191:
 * the message is prefixed with "\x19Ethereum Signed Message:\n" + byte length
 * before hashing (keccak-256) and signing. The message itself is NEVER
 * trimmed or modified — verification must use the exact original bytes.
 */

export async function signMessage(
  signer: ethers.Signer,
  message: string,
): Promise<string> {
  // signer.signMessage applies the EIP-191 personal-message prefix internally.
  return signer.signMessage(message);
}

export function verifyMessageSignature(message: string, signature: string): string {
  // ethers.verifyMessage recovers the signer address from the prefixed hash.
  return ethers.verifyMessage(message, signature);
}

export function hashMessageValue(message: string): string {
  return ethers.hashMessage(message);
}

/** The exact EIP-191 personal-message prefix for this message. */
export function personalMessagePrefix(message: string): string {
  const byteLength = ethers.toUtf8Bytes(message).length;
  return `"\x19Ethereum Signed Message:\n${byteLength}"`;
}

/** The prefixed payload that is actually hashed (shown for education). */
export function prefixedMessageBytes(message: string): string {
  const prefix = `\x19Ethereum Signed Message:\n${ethers.toUtf8Bytes(message).length}`;
  return ethers.hexlify(ethers.concat([ethers.toUtf8Bytes(prefix), ethers.toUtf8Bytes(message)]));
}

export interface EIP191Analysis {
  originalMessage: string;
  prefix: string;
  prefixedHex: string;
  messageHash: string;
  signature: string;
  recoveredAddress: string;
}

export function analyzeEIP191(message: string, signature: string): EIP191Analysis {
  return {
    originalMessage: message,
    prefix: personalMessagePrefix(message),
    prefixedHex: prefixedMessageBytes(message),
    messageHash: hashMessageValue(message),
    signature,
    recoveredAddress: verifyMessageSignature(message, signature),
  };
}
