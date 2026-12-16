import { useState } from 'react';
import { Bookmark, Check, Copy } from 'lucide-react';
import type { VaultCategory } from '../types';

interface CopySaveActionsProps {
  copyText: string;
  copyLabel?: string;
  vaultCategory: VaultCategory;
  vaultTitle: string;
  vaultSubtitle?: string;
  onSaveToVault: (item: {
    category: VaultCategory;
    title: string;
    subtitle: string;
    content: string;
  }) => boolean | void;
}

export function CopySaveActions({
  copyText,
  copyLabel = 'Copy',
  vaultCategory,
  vaultTitle,
  vaultSubtitle = '',
  onSaveToVault,
}: CopySaveActionsProps) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(copyText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSave = () => {
    const result = onSaveToVault({
      category: vaultCategory,
      title: vaultTitle,
      subtitle: vaultSubtitle,
      content: copyText,
    });
    if (result !== false) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            Copied
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" />
            {copyLabel}
          </>
        )}
      </button>

      <button
        type="button"
        onClick={handleSave}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          saved
            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
            : 'bg-slate-900/60 border-slate-700/80 text-slate-200 hover:border-emerald-400/40 hover:text-emerald-300'
        }`}
      >
        {saved ? (
          <>
            <Check className="w-3.5 h-3.5" />
            Saved
          </>
        ) : (
          <>
            <Bookmark className="w-3.5 h-3.5" />
            Save
          </>
        )}
      </button>
    </div>
  );
}
