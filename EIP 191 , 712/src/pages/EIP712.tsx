import { useEffect, useMemo, useState } from 'react';
import { Braces, Loader2, Plus, Trash2, ShieldCheck, AlertTriangle, Eye, Code2 } from 'lucide-react';
import type { UseWalletReturn } from '../hooks/useWallet';
import type { EIP712DomainInput, TypedDataTypes, TypedField, VerificationResult } from '../types/signature';
import { SUPPORTED_SOLIDITY_TYPES } from '../types/signature';
import { getSigner, friendlyWalletError } from '../services/wallet';
import { signTypedData, analyzeEIP712, buildDomain, coerceMessage } from '../services/eip712';
import { verifyEIP712 } from '../services/verification';
import { validateDomain, validateTypes, validateMessageValue, parseJsonSafe, isValidAddress } from '../utils/validation';
import { addHistoryRecord } from '../utils/storage';
import SignatureResult, { ExpandableSection } from '../components/SignatureResult';
import CodeViewer from '../components/CodeViewer';
import WalletConnect from '../components/WalletConnect';

const DEFAULT_DOMAIN: EIP712DomainInput = {
  name: 'Dual Signature Verification Studio',
  version: '1',
  chainId: 1,
  verifyingContract: '',
};

const DEFAULT_TYPES: TypedDataTypes = {
  Message: [
    { name: 'content', type: 'string' },
    { name: 'nonce', type: 'uint256' },
  ],
};

const DEFAULT_VALUES: Record<string, string> = { content: 'Hello Ethereum!', nonce: '1' };
const CHAIN_PRESETS = [1, 11155111, 137, 42161, 10, 8453, 56];

function stringifyWithBigInt(value: unknown): string {
  return JSON.stringify(
    value,
    (_k, v) => (typeof v === 'bigint' ? v.toString() : v),
    2,
  );
}

export default function EIP712({ wallet }: { wallet: UseWalletReturn }) {
  const [domain, setDomain] = useState<EIP712DomainInput>(DEFAULT_DOMAIN);
  const [types, setTypes] = useState<TypedDataTypes>(DEFAULT_TYPES);
  const [primaryType, setPrimaryType] = useState('Message');
  const [values, setValues] = useState<Record<string, string>>(DEFAULT_VALUES);
  const [expectedSigner, setExpectedSigner] = useState('');
  const [signature, setSignature] = useState('');
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonDomain, setJsonDomain] = useState('');
  const [jsonTypes, setJsonTypes] = useState('');
  const [jsonValue, setJsonValue] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [newTypeName, setNewTypeName] = useState('');

  useEffect(() => {
    if (wallet.address && !expectedSigner) setExpectedSigner(wallet.address);
  }, [wallet.address, expectedSigner]);

  // Keep the JSON editor in sync when switching into JSON mode.
  const openJsonMode = () => {
    setJsonDomain(JSON.stringify(domain, null, 2));
    setJsonTypes(JSON.stringify(types, null, 2));
    setJsonValue(JSON.stringify(values, null, 2));
    setJsonError(null);
    setJsonMode(true);
  };

  const applyJson = () => {
    setJsonError(null);
    const d = parseJsonSafe<EIP712DomainInput>(jsonDomain);
    if (!d.ok) return setJsonError(`Domain JSON: ${d.error}`);
    const t = parseJsonSafe<TypedDataTypes>(jsonTypes);
    if (!t.ok) return setJsonError(`Types JSON: ${t.error}`);
    const v = parseJsonSafe<Record<string, unknown>>(jsonValue);
    if (!v.ok) return setJsonError(`Message JSON: ${v.error}`);
    const domainCheck = validateDomain({ ...d.value, chainId: Number(d.value.chainId) });
    if (!domainCheck.valid) return setJsonError(`Domain: ${domainCheck.errors.join(' ')}`);
    const typesCheck = validateTypes(t.value, primaryType);
    if (!typesCheck.valid) return setJsonError(`Types: ${typesCheck.errors.join(' ')}`);
    setDomain({ ...d.value, chainId: Number(d.value.chainId) });
    setTypes(t.value);
    const stringValues: Record<string, string> = {};
    for (const [k, val] of Object.entries(v.value)) {
      stringValues[k] = typeof val === 'string' ? val : JSON.stringify(val);
    }
    setValues(stringValues);
    setJsonMode(false);
  };

  const primaryFields: TypedField[] = useMemo(() => types[primaryType] ?? [], [types, primaryType]);

  const preview = useMemo(() => {
    try {
      const coerced = coerceMessage(types, primaryType, values);
      return stringifyWithBigInt({ domain: buildDomain(domain), types, primaryType, message: coerced });
    } catch (e) {
      return `Preview unavailable: ${e instanceof Error ? e.message : 'invalid values'}`;
    }
  }, [domain, types, primaryType, values]);

  const validationErrors = useMemo(() => {
    const errs: string[] = [];
    errs.push(...validateDomain(domain).errors);
    errs.push(...validateTypes(types, primaryType).errors);
    errs.push(...validateMessageValue(types, primaryType, values).errors);
    return errs;
  }, [domain, types, primaryType, values]);

  const handleSign = async () => {
    setError(null);
    setResult(null);
    if (!wallet.isConnected) {
      setError('Connect your MetaMask wallet first.');
      return;
    }
    if (validationErrors.length > 0) {
      setError(`Please fix ${validationErrors.length} validation problem(s): ${validationErrors.join(' ')}`);
      return;
    }
    setIsSigning(true);
    try {
      const signer = await getSigner();
      const builtDomain = buildDomain(domain);
      const coerced = coerceMessage(types, primaryType, values);
      const sig = await signTypedData(signer, builtDomain, types, coerced);
      setSignature(sig);
      const verification = verifyEIP712(builtDomain, types, coerced, sig, expectedSigner || wallet.address || '');
      setResult(verification);
      addHistoryRecord({
        standard: 'EIP-712',
        summary: `${primaryType}: ${JSON.stringify(values)}`,
        message: JSON.stringify(values),
        signature: sig,
        walletAddress: wallet.address ?? '',
        status: verification.isValid ? 'VALID' : 'INVALID',
        typedDataJson: JSON.stringify({ domain, types, primaryType, value: values }),
      });
    } catch (e) {
      setError(friendlyWalletError(e));
    } finally {
      setIsSigning(false);
    }
  };

  const handleVerifyAgain = () => {
    if (!signature) return;
    try {
      const coerced = coerceMessage(types, primaryType, values);
      setResult(verifyEIP712(buildDomain(domain), types, coerced, signature, expectedSigner));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed.');
    }
  };

  const updateFieldType = (typeName: string, index: number, patch: Partial<TypedField>) => {
    setTypes((prev) => ({
      ...prev,
      [typeName]: prev[typeName].map((f, i) => (i === index ? { ...f, ...patch } : f)),
    }));
  };

  const removeField = (typeName: string, index: number) => {
    setTypes((prev) => ({ ...prev, [typeName]: prev[typeName].filter((_, i) => i !== index) }));
  };

  const addField = (typeName: string) => {
    setTypes((prev) => ({ ...prev, [typeName]: [...prev[typeName], { name: `field${prev[typeName].length + 1}`, type: 'string' }] }));
  };

  const addType = () => {
    const name = newTypeName.trim();
    if (!name) return;
    if (types[name]) {
      setError(`Type "${name}" already exists.`);
      return;
    }
    if (!/^[A-Z][A-Za-z0-9_]*$/.test(name)) {
      setError('Type names must start with a capital letter and contain only letters, numbers, and underscores.');
      return;
    }
    setTypes((prev) => ({ ...prev, [name]: [{ name: 'value', type: 'string' }] }));
    setNewTypeName('');
  };

  const removeType = (typeName: string) => {
    if (typeName === primaryType) {
      setError('Cannot remove the primary type. Select a different primary type first.');
      return;
    }
    setTypes((prev) => {
      const next = { ...prev };
      delete next[typeName];
      return next;
    });
  };

  const analysis = useMemo(() => {
    if (!signature || !result?.recoveredAddress) return null;
    try {
      const coerced = coerceMessage(types, primaryType, values);
      return analyzeEIP712(buildDomain(domain), types, primaryType, coerced, signature);
    } catch {
      return null;
    }
  }, [signature, result, domain, types, primaryType, values]);

  const renderFieldInput = (field: TypedField) => {
    const value = values[field.name] ?? '';
    const onChange = (v: string) => setValues((prev) => ({ ...prev, [field.name]: v }));
    if (field.type === 'bool') {
      return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base dark:border-white/15 dark:bg-black/30 dark:text-white">
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
      );
    }
    if (field.type.endsWith(']') || (types[field.type.replace(/\[\]$/, '')] && !SUPPORTED_SOLIDITY_TYPES.includes(field.type as never))) {
      return (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          placeholder={field.type.endsWith(']') ? '["a", "b"] or comma-separated values' : '{"field": "value"}'}
          spellCheck={false}
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
        />
      );
    }
    return (
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={`Enter ${field.type} value…`}
        spellCheck={false}
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base text-slate-900 dark:border-white/15 dark:bg-black/30 dark:text-white"
      />
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-3xl font-bold text-slate-900 dark:text-white">
            <Braces className="h-5 w-5 text-blue-500" /> EIP-712 Signer
          </h2>
          <p className="mt-1 max-w-2xl text-base text-slate-600 dark:text-slate-300">
            Typed structured-data signing. MetaMask shows the data as a readable form — not an opaque hash —
            so you can verify exactly what you are signing. Changing the domain, chain ID, or any field changes the signature.
          </p>
        </div>
        <button
          onClick={() => (jsonMode ? applyJson() : openJsonMode())}
          className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-base font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 dark:bg-white/10 dark:text-slate-200 dark:ring-white/15"
        >
          {jsonMode ? <Eye className="h-4 w-4" /> : <Code2 className="h-4 w-4" />}
          {jsonMode ? 'Apply JSON & return to editor' : 'Edit as JSON'}
        </button>
      </div>

      <WalletConnect wallet={wallet} />

      {error && (
        <div className="flex items-start gap-2 rounded-2xl bg-red-500/10 p-6 text-base font-medium text-red-600 ring-1 ring-red-500/30 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {jsonError && (
        <div className="flex items-start gap-2 rounded-2xl bg-red-500/10 p-6 text-base font-medium text-red-600 ring-1 ring-red-500/30 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{jsonError}</span>
        </div>
      )}

      {jsonMode ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {[
            { label: 'Domain JSON', value: jsonDomain, set: setJsonDomain },
            { label: 'Types JSON', value: jsonTypes, set: setJsonTypes },
            { label: 'Message JSON', value: jsonValue, set: setJsonValue },
          ].map((box) => (
            <div key={box.label}>
              <label className="mb-1.5 block text-base font-semibold text-slate-900 dark:text-white">{box.label}</label>
              <textarea
                value={box.value}
                onChange={(e) => box.set(e.target.value)}
                rows={14}
                spellCheck={false}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm dark:border-white/15 dark:bg-black/30 dark:text-white"
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Left: domain + message values */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
              <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Domain</h3>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-600 dark:text-slate-300">Name</label>
                    <input value={domain.name} onChange={(e) => setDomain({ ...domain, name: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base dark:border-white/15 dark:bg-black/30 dark:text-white" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-semibold text-slate-600 dark:text-slate-300">Version</label>
                    <input value={domain.version} onChange={(e) => setDomain({ ...domain, version: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base dark:border-white/15 dark:bg-black/30 dark:text-white" />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-600 dark:text-slate-300">Chain ID</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={domain.chainId}
                      onChange={(e) => setDomain({ ...domain, chainId: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
                    />
                    <div className="flex shrink-0 flex-wrap gap-1">
                      {CHAIN_PRESETS.map((c) => (
                        <button
                          key={c}
                          onClick={() => setDomain({ ...domain, chainId: c })}
                          className={`rounded-lg px-4 py-3 text-sm font-semibold ring-1 ${domain.chainId === c ? 'bg-violet-600 text-white ring-violet-600' : 'bg-white text-slate-600 ring-slate-300 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15'}`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                  {wallet.chainId !== null && wallet.chainId !== domain.chainId && (
                    <p className="mt-1 text-sm font-medium text-amber-600 dark:text-amber-400">
                      Wallet is on chain {wallet.chainId} but the domain says {domain.chainId}. The signature will still be created,
                      but a verifier expecting chain {wallet.chainId} would reject it — update the domain chain ID to match.
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1 block text-sm font-semibold text-slate-600 dark:text-slate-300">Verifying contract <span className="font-normal">(optional)</span></label>
                  <input
                    value={domain.verifyingContract ?? ''}
                    onChange={(e) => setDomain({ ...domain, verifyingContract: e.target.value })}
                    placeholder="0x… (leave empty for no contract)"
                    spellCheck={false}
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
                  />
                  {domain.verifyingContract && !isValidAddress(domain.verifyingContract) && (
                    <p className="mt-1 text-sm font-medium text-red-500">Not a valid Ethereum address.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white">Message — {primaryType}</h3>
                <select
                  value={primaryType}
                  onChange={(e) => setPrimaryType(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
                  aria-label="Primary type"
                >
                  {Object.keys(types).map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-3">
                {primaryFields.map((field) => (
                  <div key={field.name}>
                    <label className="mb-1 block text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {field.name} <span className="font-mono font-normal text-violet-600 dark:text-violet-300">{field.type}</span>
                    </label>
                    {renderFieldInput(field)}
                  </div>
                ))}
                {primaryFields.length === 0 && <p className="text-base text-slate-500">This type has no fields yet — add some in the type editor.</p>}
              </div>
              <div className="mt-4">
                <label className="mb-1 block text-sm font-semibold text-slate-600 dark:text-slate-300">Expected signer address</label>
                <input
                  value={expectedSigner}
                  onChange={(e) => setExpectedSigner(e.target.value)}
                  placeholder="0x…"
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
                />
                {expectedSigner && !isValidAddress(expectedSigner) && (
                  <p className="mt-1 text-sm font-medium text-red-500">Not a valid Ethereum address.</p>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={handleSign}
                  disabled={isSigning || !wallet.isConnected || validationErrors.length > 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3 text-base font-semibold text-white shadow-lg shadow-blue-500/25 hover:opacity-90 disabled:opacity-50"
                >
                  {isSigning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Braces className="h-4 w-4" />}
                  {isSigning ? 'Waiting for MetaMask…' : 'Sign Typed Data'}
                </button>
                <button
                  onClick={handleVerifyAgain}
                  disabled={!signature}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-base font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" /> Verify Again
                </button>
              </div>
              {validationErrors.length > 0 && (
                <ul className="mt-3 space-y-1 rounded-xl bg-amber-500/10 p-4 text-sm text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                  {validationErrors.map((err) => (
                    <li key={err}>• {err}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Right: type definitions + preview */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:bg-white/5">
              <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Type definitions</h3>
              <div className="space-y-4">
                {Object.entries(types).map(([typeName, fields]) => (
                  <div key={typeName} className="rounded-xl border border-slate-200 p-4 dark:border-slate-200">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                        {typeName} {typeName === primaryType && <span className="ml-1 rounded bg-violet-500/15 px-1.5 py-0.5 text-sm font-semibold text-violet-600 dark:text-violet-300">PRIMARY</span>}
                      </span>
                      <button onClick={() => removeType(typeName)} className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10" title={`Remove type ${typeName}`}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {fields.map((field, i) => (
                      <div key={i} className="mb-2 flex gap-2">
                        <input
                          value={field.name}
                          onChange={(e) => updateFieldType(typeName, i, { name: e.target.value })}
                          placeholder="field name"
                          className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono text-sm dark:border-white/15 dark:bg-black/30 dark:text-white"
                        />
                        <select
                          value={SUPPORTED_SOLIDITY_TYPES.includes(field.type as never) || field.type.endsWith('[]') ? field.type : 'string'}
                          onChange={(e) => updateFieldType(typeName, i, { type: e.target.value })}
                          className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm dark:border-white/15 dark:bg-black/30 dark:text-white"
                        >
                          {[...SUPPORTED_SOLIDITY_TYPES, 'string[]', 'uint256[]', 'address[]'].map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                          {Object.keys(types).filter((t) => t !== typeName).map((t) => (
                            <option key={t} value={t}>{t} (struct)</option>
                          ))}
                        </select>
                        <button onClick={() => removeField(typeName, i)} className="shrink-0 rounded-lg p-1.5 text-red-500 hover:bg-red-500/10" title="Remove field">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <button onClick={() => addField(typeName)} className="inline-flex items-center gap-1 rounded-lg px-4 py-3 text-sm font-semibold text-violet-600 hover:bg-violet-500/10 dark:text-violet-300">
                      <Plus className="h-3.5 w-3.5" /> Add field
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  placeholder="New type name, e.g. Person"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base dark:border-white/15 dark:bg-black/30 dark:text-white"
                />
                <button onClick={addType} className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-violet-600 px-4 py-3 text-base font-semibold text-white hover:bg-violet-700">
                  <Plus className="h-4 w-4" /> Add type
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Supported: string, bool, address, uint8/16/32/256, int256, bytes32 — plus nested structs and arrays.
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-base font-semibold text-slate-900 dark:text-white">Human-readable typed-data preview</p>
              <CodeViewer value={preview} label="EIP-712 typed data" maxHeight="max-h-80" />
            </div>
          </div>
        </div>
      )}

      {/* Result + analysis */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          {result ? (
            <SignatureResult result={result} signature={signature} />
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-white/15">
              <ShieldCheck className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 font-medium text-slate-700 dark:text-slate-200">No signature yet</p>
              <p className="mt-1 text-base text-slate-500 dark:text-slate-400">Fill in the domain, types, and message, then sign with MetaMask.</p>
            </div>
          )}
          {signature && (
            <div className="mt-4">
              <CodeViewer value={signature} label="signature (65 bytes)" />
            </div>
          )}
        </div>
        <div>
          {analysis && (
            <ExpandableSection title="Signature Analysis — EIP-712 internals" defaultOpen>
              <div className="space-y-4 text-base">
                <div>
                  <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Domain separator — keccak256 of the EIP712Domain struct</p>
                  <CodeViewer value={analysis.domainSeparator} label="domainSeparator" />
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Struct hash — keccak256 of the {analysis.primaryType} struct</p>
                  <CodeViewer value={analysis.structHash} label="structHash" />
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Final EIP-712 digest — keccak256("\x19\x01" ‖ domainSeparator ‖ structHash)</p>
                  <CodeViewer value={analysis.digest} label="digest" />
                </div>
                <div>
                  <p className="mb-1 text-sm font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Recovered signer</p>
                  <CodeViewer value={analysis.recoveredAddress} label="address" />
                </div>
                <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  The <code className="font-mono">0x1901</code> prefix marks this as EIP-712 data — different from the EIP-191
                  personal-message prefix — so a signature for one standard cannot be replayed as the other.
                </p>
              </div>
            </ExpandableSection>
          )}
          <div className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm leading-relaxed text-amber-800 dark:text-amber-200">
            <strong>Replay safety is not automatic.</strong> EIP-712 only binds the signature to this domain
            (name, version, chainId, verifying contract). A verifier must still check the nonce, deadline, chain ID,
            and verifying contract — otherwise the same signature could be replayed elsewhere.
          </div>
        </div>
      </div>
    </div>
  );
}
