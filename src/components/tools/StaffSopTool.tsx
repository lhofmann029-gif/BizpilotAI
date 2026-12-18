import { useState } from 'react';
import { ClipboardCheck, Loader2, Printer } from 'lucide-react';
import type {
  BusinessProfile,
  RefineMode,
  StaffSopResult,
  VaultCategory,
} from '../../types';
import { generateToolOutput, refineToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';
import { RefineBar } from '../RefineBar';

interface StaffSopToolProps {
  profile: BusinessProfile;
  isPro: boolean;
  onBeforeGenerate: () => boolean;
  onGenerationSuccess: () => void;
  onRequireUpgrade: (featureLabel?: string) => void;
  onSaveToVault: (item: {
    category: VaultCategory;
    title: string;
    subtitle: string;
    content: string;
  }) => boolean | void;
}

const SOP_TYPES = [
  'Opening & Closing Checklist',
  'Customer Phone & Inquiry Script',
  'Complaint & Refund Handling SOP',
  'New Customer Onboarding Flow',
  'Weekly Inventory & Quality Audit',
];

export function StaffSopTool({
  profile,
  isPro,
  onBeforeGenerate,
  onGenerationSuccess,
  onRequireUpgrade,
  onSaveToVault,
}: StaffSopToolProps) {
  const [sopType, setSopType] = useState(SOP_TYPES[0]);
  const [customNotes, setCustomNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [refiningMode, setRefiningMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StaffSopResult | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onBeforeGenerate()) return;

    setLoading(true);
    setError(null);
    try {
      const data = await generateToolOutput<StaffSopResult>('sop', profile, {
        sopType,
        customNotes,
      });
      setResult(data);
      onGenerationSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefine = async (refineMode: RefineMode) => {
    if (!result) return;
    setRefiningMode(refineMode);
    setError(null);
    try {
      const updated = await refineToolOutput<StaffSopResult>(
        'sop',
        profile,
        result,
        refineMode
      );
      setResult(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refinement failed.');
    } finally {
      setRefiningMode(null);
    }
  };

  const buildPlainTextSop = (sop: StaffSopResult): string => {
    const stepsText = sop.checklist
      .map(
        (s) =>
          `${s.stepNumber}. [ ] ${s.action}\n    ${s.detail}\n    Verify: ${s.verifyCriteria}`
      )
      .join('\n\n');
    const scriptsText = sop.scripts
      .map((sc) => `Script — ${sc.situation}:\n"${sc.scriptText}"`)
      .join('\n\n');
    const standardsText = sop.qualityStandards.map((q) => `- ${q}`).join('\n');

    return `${sop.title}\nOwner: ${sop.roleOwner} | Est. Time: ${sop.estimatedTime}\nPurpose: ${sop.purpose}\n\nSTEP-BY-STEP CHECKLIST\n${stepsText}\n\nWORD-FOR-WORD SCRIPTS\n${scriptsText}\n\nQUALITY STANDARDS\n${standardsText}`;
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="glass-card rounded-xl p-4 sm:p-6 no-print">
        <div className="pb-5 border-b border-slate-200 dark:border-slate-800/80">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Team SOP &amp; Checklist Generator
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Create step-by-step opening/closing checklists and employee training guides strictly for{' '}
            <span className="font-medium text-emerald-700 dark:text-emerald-300">
              {profile.businessName.trim() || 'your business'}
            </span>
            .
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
              SOP Template Type
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg w-full sm:w-fit max-w-full">
              {SOP_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSopType(type)}
                  className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-normal text-left sm:whitespace-nowrap cursor-pointer ${
                    sopType === type
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="sop-notes"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              House Rules, POS/Software, or Specific Requirements (Optional)
            </label>
            <textarea
              id="sop-notes"
              rows={3}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder={
                profile.businessName.trim()
                  ? `Add specific standards, tools, or procedures used at ${profile.businessName} (${profile.industry || 'your team'})...`
                  : 'Add specific house rules, tools, or step requirements for your team (optional)...'
              }
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y transition-all duration-200 ease-out"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building Team SOP...
                </>
              ) : (
                <>
                  <ClipboardCheck className="w-4 h-4" />
                  Build Printable SOP &amp; Checklist
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-200 rounded-xl px-5 py-4 text-sm animate-enter"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="glass-card rounded-xl p-6 space-y-4 animate-enter">
          <div className="h-6 w-64 rounded shimmer-line" />
          <div className="h-4 w-full rounded shimmer-line" />
          <div className="h-40 w-full rounded shimmer-line" />
        </div>
      )}

      {!loading && result && (
        <div className="space-y-4 animate-enter">
          <article className="glass-card rounded-xl p-4 sm:p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800/80">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {result.roleOwner}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Est. {result.estimatedTime}</span>
                  <span aria-hidden="true">·</span>
                  <span>{profile.businessName}</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-slate-50 mt-1">
                  {result.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-3xl">
                  {result.purpose}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print SOP
                </button>
                <CopySaveActions
                  copyText={buildPlainTextSop(result)}
                  copyLabel="Copy Full SOP"
                  vaultCategory="Staff SOPs"
                  vaultTitle={result.title}
                  vaultSubtitle={`${result.roleOwner} · ${profile.businessName}`}
                  onSaveToVault={onSaveToVault}
                />
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                Step-by-Step Checklist
              </h4>
              <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border border-slate-200 dark:border-slate-800/80 rounded-lg bg-slate-50/70 dark:bg-[#040b18]/50">
                {result.checklist.map((step) => (
                  <div key={step.stepNumber} className="p-4 flex items-start gap-3.5">
                    <div className="w-6 h-6 rounded border border-emerald-500/40 bg-emerald-500/15 text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {step.stepNumber}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {step.action}
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {step.detail}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          Verification:{' '}
                        </span>
                        {step.verifyCriteria}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {result.scripts?.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Word-for-Word Team Scripts
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {result.scripts.map((sc, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-slate-50 dark:bg-[#040b18]/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-2"
                    >
                      <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {sc.situation}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-200 italic leading-relaxed">
                        “{sc.scriptText}”
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {result.qualityStandards?.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Team Quality Standards
                </h4>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-slate-700 dark:text-slate-200">
                  {result.qualityStandards.map((std, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        className="text-emerald-600 dark:text-emerald-400 font-bold"
                        aria-hidden="true"
                      >
                        ✓
                      </span>
                      <span>{std}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>

          <RefineBar
            isPro={isPro}
            refiningMode={refiningMode}
            onRefine={handleRefine}
            onRequireUpgrade={() => onRequireUpgrade('1-Click Regenerate & Refine')}
          />
        </div>
      )}
    </div>
  );
}
