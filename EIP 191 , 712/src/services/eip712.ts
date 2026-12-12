import { ethers } from 'ethers';
import type { EIP712DomainInput, TypedDataTypes } from '../types/signature';

/**
 * EIP-712 — typed structured-data signing.
 *
 * The digest is: keccak256("\x19\x01" ‖ domainSeparator ‖ structHash)
 * where domainSeparator = hash of the EIP712Domain struct and
 * structHash = hash of the primary-type struct.
 * ethers v6 TypedDataEncoder implements all of this.
 */

export function buildDomain(input: EIP712DomainInput): ethers.TypedDataDomain {
  const domain: Record<string, unknown> = {
    name: input.name,
    version: input.version,
    chainId: input.chainId,
  };
  if (input.verifyingContract && input.verifyingContract.trim() !== '') {
    domain.verifyingContract = input.verifyingContract.trim();
  }
  return domain as ethers.TypedDataDomain;
}

/** Coerce a raw user-entered value to the JS value ethers expects for a type. */
export function coerceValue(
  type: string,
  raw: unknown,
  types: TypedDataTypes,
): unknown {
  if (type.endsWith(']')) {
    // Array type: accept a JSON array, or a comma-separated list for primitives.
    const base = type.slice(0, type.lastIndexOf('['));
    let arr: unknown[];
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.startsWith('[')) {
        arr = JSON.parse(trimmed) as unknown[];
      } else if (trimmed === '') {
        arr = [];
      } else {
        arr = trimmed.split(',').map((s) => s.trim());
      }
    } else if (Array.isArray(raw)) {
      arr = raw;
    } else {
      throw new Error(`Expected an array for type ${type}.`);
    }
    return arr.map((item) => coerceValue(base, item, types));
  }

  const base = type;
  if (base.startsWith('uint') || base.startsWith('int')) {
    if (typeof raw === 'bigint' || typeof raw === 'number') return raw;
    const s = String(raw).trim();
    if (s === '') throw new Error(`Empty value for integer type ${type}.`);
    return BigInt(s);
  }
  if (base === 'bool') {
    if (typeof raw === 'boolean') return raw;
    const s = String(raw).trim().toLowerCase();
    if (s === 'true') return true;
    if (s === 'false') return false;
    throw new Error(`Value "${raw}" is not a boolean.`);
  }
  if (base === 'address') {
    return ethers.getAddress(String(raw).trim());
  }
  if (base === 'bytes32') {
    return String(raw).trim();
  }
  if (base === 'string') {
    return String(raw);
  }
  // Nested struct: value is a JSON object (or already an object).
  if (types[base]) {
    const obj = typeof raw === 'string' ? (JSON.parse(raw) as Record<string, unknown>) : (raw as Record<string, unknown>);
    if (typeof obj !== 'object' || obj === null || Array.isArray(obj)) {
      throw new Error(`Expected a JSON object for struct ${base}.`);
    }
    return coerceMessage(types, base, obj);
  }
  throw new Error(`Unsupported type "${type}".`);
}

/** Coerce a whole message object (raw string values) for a primary type. */
export function coerceMessage(
  types: TypedDataTypes,
  primaryType: string,
  rawValue: Record<string, unknown>,
): Record<string, unknown> {
  const fields = types[primaryType];
  if (!fields) throw new Error(`Primary type "${primaryType}" is not defined.`);
  const out: Record<string, unknown> = {};
  for (const field of fields) {
    out[field.name] = coerceValue(field.type, rawValue[field.name], types);
  }
  return out;
}

export async function signTypedData(
  signer: ethers.Signer,
  domain: ethers.TypedDataDomain,
  types: TypedDataTypes,
  value: Record<string, unknown>,
): Promise<string> {
  return signer.signTypedData(domain, types, value);
}

export function verifyTypedDataSignature(
  domain: ethers.TypedDataDomain,
  types: TypedDataTypes,
  value: Record<string, unknown>,
  signature: string,
): string {
  return ethers.verifyTypedData(domain, types, value, signature);
}

export function hashDomainSeparator(domain: ethers.TypedDataDomain): string {
  return ethers.TypedDataEncoder.hashDomain(domain);
}

export function hashStructHash(
  types: TypedDataTypes,
  primaryType: string,
  value: Record<string, unknown>,
): string {
  return ethers.TypedDataEncoder.hashStruct(primaryType, types, value);
}

export function hashTypedDataDigest(
  domain: ethers.TypedDataDomain,
  types: TypedDataTypes,
  value: Record<string, unknown>,
): string {
  return ethers.TypedDataEncoder.hash(domain, types, value);
}

export interface EIP712Analysis {
  domain: ethers.TypedDataDomain;
  types: TypedDataTypes;
  primaryType: string;
  message: Record<string, unknown>;
  domainSeparator: string;
  structHash: string;
  digest: string;
  signature: string;
  recoveredAddress: string;
}

export function analyzeEIP712(
  domain: ethers.TypedDataDomain,
  types: TypedDataTypes,
  primaryType: string,
  value: Record<string, unknown>,
  signature: string,
): EIP712Analysis {
  return {
    domain,
    types,
    primaryType,
    message: value,
    domainSeparator: hashDomainSeparator(domain),
    structHash: hashStructHash(types, primaryType, value),
    digest: hashTypedDataDigest(domain, types, value),
    signature,
    recoveredAddress: verifyTypedDataSignature(domain, types, value, signature),
  };
}
