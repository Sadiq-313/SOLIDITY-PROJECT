import { ethers } from 'ethers';
import type { EIP712DomainInput, TypedDataTypes } from '../types/signature';
import { SUPPORTED_SOLIDITY_TYPES } from '../types/signature';

export function isValidAddress(address: string): boolean {
  if (!address) return false;
  try {
    return ethers.isAddress(address);
  } catch {
    return false;
  }
}

/** A valid ECDSA signature: 0x + 130 hex chars (r 32B + s 32B + v 1B). */
export function isValidSignatureFormat(signature: string): boolean {
  if (!signature) return false;
  return /^0x[0-9a-fA-F]{130}$/.test(signature.trim());
}

export function isValidChainId(chainId: unknown): boolean {
  if (typeof chainId === 'number') return Number.isInteger(chainId) && chainId > 0;
  if (typeof chainId === 'string') {
    if (chainId.trim() === '') return false;
    const n = Number(chainId);
    return Number.isInteger(n) && n > 0;
  }
  return false;
}

export function isSupportedSolidityType(type: string): boolean {
  const base = type.replace(/\[\]$/, '').replace(/\[\d+\]$/, '');
  if ((SUPPORTED_SOLIDITY_TYPES as readonly string[]).includes(base)) return true;
  // A nested struct name is also allowed (it must be defined in the types map).
  return /^[A-Z][A-Za-z0-9_]*$/.test(base);
}

export interface TypedDataValidation {
  valid: boolean;
  errors: string[];
}

export function validateDomain(domain: EIP712DomainInput): TypedDataValidation {
  const errors: string[] = [];
  if (!domain.name || domain.name.trim() === '') errors.push('Domain name is required.');
  if (!domain.version || domain.version.trim() === '') errors.push('Domain version is required.');
  if (!isValidChainId(domain.chainId)) errors.push('Chain ID must be a positive integer.');
  if (domain.verifyingContract && domain.verifyingContract.trim() !== '' && !isValidAddress(domain.verifyingContract)) {
    errors.push('Verifying contract must be a valid Ethereum address (or left empty).');
  }
  return { valid: errors.length === 0, errors };
}

export function validateTypes(types: TypedDataTypes, primaryType: string): TypedDataValidation {
  const errors: string[] = [];
  const typeNames = Object.keys(types);
  if (typeNames.length === 0) errors.push('At least one type definition is required.');
  if (!types[primaryType]) errors.push(`Primary type "${primaryType}" is not defined in the types.`);
  for (const [typeName, fields] of Object.entries(types)) {
    if (!typeName || typeName.trim() === '') errors.push('Type names must not be empty.');
    if (typeName === 'EIP712Domain') {
      errors.push('Do not define EIP712Domain yourself — ethers.js adds it automatically.');
    }
    if (!Array.isArray(fields) || fields.length === 0) {
      errors.push(`Type "${typeName}" must have at least one field.`);
      continue;
    }
    const seen = new Set<string>();
    for (const field of fields) {
      if (!field.name || field.name.trim() === '') errors.push(`Type "${typeName}" has a field with an empty name.`);
      if (seen.has(field.name)) errors.push(`Type "${typeName}" has a duplicate field "${field.name}".`);
      seen.add(field.name);
      if (!isSupportedSolidityType(field.type)) {
        errors.push(`Type "${typeName}" field "${field.name}" uses unsupported type "${field.type}".`);
      } else {
        const base = field.type.replace(/\[\]$/, '').replace(/\[\d+\]$/, '');
        const isPrimitive = (SUPPORTED_SOLIDITY_TYPES as readonly string[]).includes(base);
        if (!isPrimitive && !types[base]) {
          errors.push(`Type "${typeName}" field "${field.name}" references unknown struct "${base}".`);
        }
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validate a message value against its type definitions.
 * Values are the raw user-entered strings; this checks they can be coerced.
 */
export function validateMessageValue(
  types: TypedDataTypes,
  primaryType: string,
  value: Record<string, unknown>,
): TypedDataValidation {
  const errors: string[] = [];
  const fields = types[primaryType];
  if (!fields) {
    errors.push(`Primary type "${primaryType}" is not defined.`);
    return { valid: false, errors };
  }
  for (const field of fields) {
    const raw = value[field.name];
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      errors.push(`Field "${field.name}" (${field.type}) is required.`);
      continue;
    }
    const base = field.type.replace(/\[\]$/, '').replace(/\[\d+\]$/, '');
    const isArray = field.type !== base;
    if (isArray) {
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (!Array.isArray(parsed)) errors.push(`Field "${field.name}" must be a JSON array.`);
      } catch {
        errors.push(`Field "${field.name}" must be a valid JSON array.`);
      }
      continue;
    }
    if (base.startsWith('uint') || base.startsWith('int')) {
      try {
        BigInt(String(raw));
      } catch {
        errors.push(`Field "${field.name}" must be a valid integer for ${field.type}.`);
      }
    } else if (base === 'bool') {
      if (String(raw).toLowerCase() !== 'true' && String(raw).toLowerCase() !== 'false') {
        errors.push(`Field "${field.name}" must be "true" or "false".`);
      }
    } else if (base === 'address') {
      if (!isValidAddress(String(raw))) errors.push(`Field "${field.name}" must be a valid Ethereum address.`);
    } else if (base === 'bytes32') {
      if (!/^0x[0-9a-fA-F]{64}$/.test(String(raw).trim())) {
        errors.push(`Field "${field.name}" must be a 0x-prefixed 32-byte hex value.`);
      }
    } else if (!isSupportedSolidityType(base) && types[base]) {
      // Nested struct supplied as JSON object.
      try {
        const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          errors.push(`Field "${field.name}" must be a JSON object for struct ${base}.`);
        }
      } catch {
        errors.push(`Field "${field.name}" must be valid JSON for struct ${base}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function parseJsonSafe<T>(text: string): { ok: true; value: T } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) as T };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Invalid JSON.' };
  }
}
