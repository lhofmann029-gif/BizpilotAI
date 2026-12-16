import { useState } from 'react';
import { Loader2, Terminal } from 'lucide-react';
import type { BusinessProfile, PromptArchitectResult, VaultCategory } from '../../types';
import { generateToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';

interface PromptArchitectToolProps {
  profile: BusinessProfile;
  onBeforeGenerate: () => boolean;
  onGenerationSuccess: () => void;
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

const QUICK_TASKS = [
  'Create a 90-day local SEO & Google Maps growth plan',
  'Draft a quarterly employee performance review rubric',
  'Analyze my pricing and design a higher-margin bundle or VIP tier',
];

export function PromptArchitectTool({
  profile,
  onBeforeGenerate,
  onGenerationSuccess,
  onSaveToVault,
}: PromptArchitectToolProps) {
  const [targetModel, setTargetModel] = useState(TARGET_MODELS[0].id);
  const [taskGoal, setTaskGoal] = useState('');
  const [outputNeeds, setOutputNeeds] = useState('');
  const [loading, setLoading] = useState(false);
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

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800/80">
          <div>
            <h2 className="text-xl font-bold text-slate-50">
              Master AI Prompt Builder
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Turn any rough business goal into an engineered, copy-pasteable prompt pre-loaded with{' '}
              <span className="font-medium text-emerald-300">{profile.businessName}</span> context.
            </p>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-200 mb-1.5">
              Target AI Platform
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#040b18]/80 border border-slate-800 rounded-lg w-fit">
              {TARGET_MODELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  title={m.hint}
                  onClick={() => setTargetModel(m.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    targetModel === m.id
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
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
                className="text-xs font-semibold text-slate-200"
              >
                What rough business goal do you want to solve?
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_TASKS.map((qt, i) => (
                  <button
                    key={qt}
                    type="button"
                    onClick={() => {
                      setTaskGoal(qt);
                      setError(null);
                    }}
                    className="px-2 py-1 text-xs text-slate-300 bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-300 border border-slate-700/70 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              placeholder="e.g., Build a 90-day local SEO & partner referral playbook with outreach templates for nearby complementary businesses."
              className="w-full px-3.5 py-2.5 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400 resize-y"
            />
          </div>

          <div>
            <label
              htmlFor="prompt-constraints"
              className="block text-xs font-semibold text-slate-200 mb-1.5"
            >
              Desired Format or Constraints (Optional)
            </label>
            <input
              id="prompt-constraints"
              type="text"
              value={outputNeeds}
              onChange={(e) => setOutputNeeds(e.target.value)}
              placeholder="e.g., Output as a markdown table + weekly action checklist, avoid corporate jargon"
              className="w-full px-3.5 py-2 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          className="bg-red-950/60 border border-red-500/40 text-red-200 rounded-xl px-5 py-4 text-sm"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="glass-card rounded-xl p-6 space-y-4 animate-pulse">
          <div className="h-5 w-48 bg-slate-700 rounded" />
          <div className="h-56 w-full bg-slate-800/80 rounded" />
        </div>
      )}

      {!loading && result && (
        <article className="glass-card rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-800/80">
            <div>
              <div className="text-xs font-semibold text-emerald-400">
                Engineered for {result.targetModel}
              </div>
              <h3 className="text-lg font-bold text-slate-50 mt-0.5">{result.promptTitle}</h3>
              <p className="text-sm text-slate-300 mt-1">{result.whyItWorks}</p>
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

          <pre className="bg-[#040b18]/90 border border-slate-800 text-emerald-100 rounded-lg p-5 text-xs sm:text-sm font-mono whitespace-pre-wrap leading-relaxed overflow-x-auto">
            {result.masterPrompt}
          </pre>

          {result.usageTips?.length > 0 && (
            <div className="pt-2 border-t border-slate-800/80">
              <h4 className="text-xs font-bold text-slate-100 mb-2">
                How to Get the Best Output
              </h4>
              <ul className="space-y-1.5 text-sm text-slate-300">
                {result.usageTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-emerald-400 font-semibold mt-0.5 tabular-nums">
                      0{idx + 1}.
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}
    </div>
  );
}
