import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { copyToClipboard } from '../utils/formatting';

interface CodeViewerProps {
  value: string;
  label?: string;
  language?: string;
  maxHeight?: string;
}

export default function CodeViewer({ value, label, language = 'text', maxHeight = 'max-h-64' }: CodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl bg-charcoal-950 ring-1 ring-white/10">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <span className="text-sm font-medium uppercase tracking-wider text-slate-400">
          {label ?? language}
        </span>
        <button
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded-md px-4 py-3 text-sm font-semibold text-slate-300 hover:bg-white/10"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className={`${maxHeight} overflow-auto p-4 font-mono text-sm leading-relaxed text-slate-200`}>
        <code>{value}</code>
      </pre>
    </div>
  );
}
