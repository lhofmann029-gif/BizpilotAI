import { useState } from 'react';
import { Loader2, Terminal } from 'lucide-react';
import type {
  BusinessProfile,
  PromptArchitectResult,
  RefineMode,
  VaultCategory,
} from '../../types';
import { generateToolOutput, refineToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';
import { RefineBar } from '../RefineBar';

interface PromptArchitectToolProps {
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

const TARGET_MODELS = [
  {
    id: 'Claude',
    label: 'Claude (XML Tags)',
    hint: 'Uses <role>, <business_context>, <task>, and <output_format> tags',
  },
  {
    id: 'ChatGPT',
    label: 'ChatGPT (Markdown System)',
    hint: 'Uses structured Markdown system roles and step constraints',
  },
  {
    id: 'Gemini',
    label: 'Gemini (System + Task)',
    hint: 'Uses structured context blocks and clear output formatting rules',
  },
];

function buildQuickTasks(profile: BusinessProfile): string[] {
  const biz = profile.businessName.trim() || 'my business';
  const city = profile.location.trim() || 'my local area';
  const leadOffer =
    profile.servicesAndPricing
      .split(',')[0]
      ?.replace(/\([^)]*\)/g, '')
      .trim() ||
    profile.industry.trim() ||
    'core offering';

  return [
    `Create a 90-day local growth & referral plan for ${biz} in ${city}`,
    `Draft a team training & quality scorecard tailored for ${biz}`,
    `Package and bundle ${leadOffer} at ${biz} to boost average order value`,
  ];
}

export function PromptArchitectTool({
  profile,
  isPro,
  onBeforeGenerate,
  onGenerationSuccess,
  onRequireUpgrade,
  onSaveToVault,
}: PromptArchitectToolProps) {
  const [targetModel, setTargetModel] = useState(TARGET_MODELS[0].id);
  const [taskGoal, setTaskGoal] = useState('');
  const [outputNeeds, setOutputNeeds] = useState('');
  const [loading, setLoading] = useState(false);
  const [refiningMode, setRefiningMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PromptArchitectResult | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskGoal.trim()) {
      setError('Describe the business goal or task you want the prompt to solve.');
      return;
    }
    if (!onBeforeGenerate()) return;

    setLoading(true);
    setError(null);
    try {
      const data = await generateToolOutput<PromptArchitectResult>('prompt', profile, {
        targetModel,
        taskGoal,
        outputNeeds,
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
      const updated = await refineToolOutput<PromptArchitectResult>(
        'prompt',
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

  return (
    <div className="space-y-6 animate-enter">
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800/80">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Master AI Prompt Builder
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Turn any rough business goal into an engineered, copy-pasteable prompt pre-loaded strictly with{' '}
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                {profile.businessName.trim() || 'your business'}
              </span>{' '}
              context.
            </p>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
              Target AI Platform
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg w-full sm:w-fit max-w-full">
              {TARGET_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  title={m.hint}
                  onClick={() => setTargetModel(m.id)}
                  className={`min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-normal text-left sm:whitespace-nowrap cursor-pointer ${
                    targetModel === m.id
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="prompt-goal"
                className="text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                What rough business goal do you want to solve?
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {buildQuickTasks(profile).map((qt, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      setTaskGoal(qt);
                      setError(null);
                    }}
                    className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-xs text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-800 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700/70 rounded transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Example {i + 1}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              id="prompt-goal"
              rows={3}
              value={taskGoal}
              onChange={(e) => setTaskGoal(e.target.value)}
              placeholder={
                profile.businessName.trim()
                  ? `Describe the exact outcome you want for ${profile.businessName} (${profile.industry || 'your business'})...`
                  : 'Describe the exact business goal or project you want the AI prompt to solve...'
              }
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y transition-all duration-200 ease-out"
            />
          </div>

          <div>
            <label
              htmlFor="prompt-constraints"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Desired Format or Constraints (Optional)
            </label>
            <input
              id="prompt-constraints"
              type="text"
              value={outputNeeds}
              onChange={(e) => setOutputNeeds(e.target.value)}
              placeholder="e.g., Output as a markdown table + weekly action checklist, avoid corporate jargon"
              className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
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
                  Building {targetModel} Prompt...
                </>
              ) : (
                <>
                  <Terminal className="w-4 h-4" />
                  Build Master {targetModel} Prompt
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
          <div className="h-5 w-48 rounded shimmer-line" />
          <div className="h-56 w-full rounded shimmer-line" />
        </div>
      )}

      {!loading && result && (
        <div className="space-y-4 animate-enter">
          <article className="glass-card rounded-xl p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800/80">
              <div>
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Engineered for {result.targetModel}
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50 mt-0.5">
                  {result.promptTitle}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  {result.whyItWorks}
                </p>
              </div>

              <CopySaveActions
                copyText={result.masterPrompt}
                copyLabel="Copy Master Prompt"
                vaultCategory="AI Prompts"
                vaultTitle={result.promptTitle}
                vaultSubtitle={`${result.targetModel} · ${profile.businessName}`}
                onSaveToVault={onSaveToVault}
              />
            </div>

            <pre className="bg-slate-900 dark:bg-[#040b18]/90 border border-slate-800 text-emerald-100 rounded-lg p-5 text-xs sm:text-sm font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {result.masterPrompt}
            </pre>

            {result.usageTips?.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">
                  How to Get the Best Output
                </h4>
                <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {result.usageTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5 tabular-nums">
                        0{idx + 1}.
                      </span>
                      <span>{tip}</span>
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
