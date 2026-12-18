import { useState } from 'react';
import { Bookmark, Check, Copy } from 'lucide-react';
import type { VaultCategory } from '../types';
import { copyTextSafely } from '../utils/clipboard';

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
    const ok = await copyTextSafely(copyText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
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
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={handleCopy}
        className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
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
        className={`min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
          saved
            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
            : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300'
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
