import { Crown, Languages, Loader2, Lock, Minimize2, Sparkles, Wand2 } from 'lucide-react';
import type { RefineMode } from '../types';

interface RefineBarProps {
  isPro: boolean;
  refiningMode: RefineMode | null;
  onRefine: (mode: RefineMode) => void;
  onRequireUpgrade: () => void;
}

const REFINE_ACTIONS: Array<{
  mode: RefineMode;
  label: string;
  icon: typeof Minimize2;
}> = [
  { mode: 'shorter', label: 'Shorter', icon: Minimize2 },
  { mode: 'persuasive', label: 'More Persuasive', icon: Sparkles },
  { mode: 'luxury', label: 'More Luxury', icon: Crown },
  { mode: 'spanish', label: 'Translate to Spanish', icon: Languages },
];

export function RefineBar({
  isPro,
  refiningMode,
  onRefine,
  onRequireUpgrade,
}: RefineBarProps) {
  const busy = refiningMode !== null;

  return (
    <div className="glass-card-subtle rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print animate-enter">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
        <Wand2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Regenerate &amp; Refine</span>
        {!isPro && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <Lock className="w-3 h-3" />
            BizPilot Plus
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {REFINE_ACTIONS.map(({ mode, label, icon: Icon }) => {
          const isThisLoading = refiningMode === mode;
          return (
            <button
              key={mode}
              type="button"
              disabled={busy}
              onClick={() => {
                if (!isPro) {
                  onRequireUpgrade();
                  return;
                }
                onRefine(mode);
              }}
              className={`min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                isPro
                  ? 'bg-white dark:bg-slate-900/75 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 hover:text-emerald-700 dark:hover:text-emerald-300'
                  : 'bg-slate-100/80 dark:bg-slate-900/40 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 hover:text-emerald-700 dark:hover:text-emerald-300'
              }`}
            >
              {isThisLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-500" />
              ) : !isPro ? (
                <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Icon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{isThisLoading ? 'Refining...' : label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
