import { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import type { BusinessProfile, LeadFollowUpResult, VaultCategory } from '../../types';
import { generateToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';

interface LeadFollowUpToolProps {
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

const SCENARIOS = [
  'Unpaid Quote / Invoice',
  'Missed Meeting / No-Show',
  'Past Customer Win-Back',
  'New Inbound Lead',
  'Local B2B Partnership Outreach',
];

export function LeadFollowUpTool({
  profile,
  onBeforeGenerate,
  onGenerationSuccess,
  onSaveToVault,
}: LeadFollowUpToolProps) {
  const [scenario, setScenario] = useState(SCENARIOS[0]);
  const [leadDetails, setLeadDetails] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LeadFollowUpResult | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onBeforeGenerate()) return;

    setLoading(true);
    setError(null);
    try {
      const data = await generateToolOutput<LeadFollowUpResult>('followup', profile, {
        scenario,
        leadDetails,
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
        <div className="pb-5 border-b border-slate-800/80">
          <h2 className="text-xl font-bold text-slate-50">
            Follow-Up & Sales Outreach Writer
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            Generate custom follow-up emails, texts, and DMs for{' '}
            <span className="font-medium text-emerald-300">{profile.businessName}</span>
            <span className="mx-1.5 text-slate-500" aria-hidden="true">·</span>
            <span>{profile.brandTone} voice</span>
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-200 mb-1.5">
              Outreach Scenario
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#040b18]/80 border border-slate-800 rounded-lg w-fit">
              {SCENARIOS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setScenario(item)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scenario === item
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="lead-details"
              className="block text-xs font-semibold text-slate-200 mb-1.5"
            >
              Lead Context / Offer Incentive (Optional)
            </label>
            <textarea
              id="lead-details"
              rows={3}
              value={leadDetails}
              onChange={(e) => setLeadDetails(e.target.value)}
              placeholder="e.g., Sent a $1,200 proposal 4 days ago and haven't heard back. Offering a bonus deliverable or 10% early-bird perk if confirmed by Friday."
              className="w-full px-3.5 py-2.5 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400 resize-y"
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
                  Writing 5-Step Sequence...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Generate Follow-Up Sequence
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
        <div className="space-y-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="glass-card rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-44 bg-slate-700 rounded" />
              <div className="h-16 w-full bg-slate-800/80 rounded" />
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <div className="space-y-4">
          <div className="glass-card rounded-xl px-5 py-4">
            <h3 className="text-base font-bold text-slate-50">{result.sequenceTitle}</h3>
            <p className="text-sm text-slate-300 mt-1">{result.strategyNote}</p>
          </div>

          <div className="space-y-3">
            {result.touchpoints.map((step, index) => {
              const formattedCopy = step.subject
                ? `Subject: ${step.subject}\n\n${step.message}`
                : step.message;

              return (
                <article
                  key={`${step.timing}-${index}`}
                  className="glass-card rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-mono font-semibold text-slate-100 tabular-nums">
                        Step {index + 1}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-400">{step.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{step.timing}</span>
                      <span aria-hidden="true">·</span>
                      <span>Goal: {step.goal}</span>
                    </div>

                    <CopySaveActions
                      copyText={formattedCopy}
                      copyLabel={`Copy ${step.channel}`}
                      vaultCategory="Lead Follow-Up"
                      vaultTitle={`${scenario} — ${step.channel} (${step.timing})`}
                      vaultSubtitle={profile.businessName}
                      onSaveToVault={onSaveToVault}
                    />
                  </div>

                  {step.subject && (
                    <div className="text-sm font-semibold text-slate-100 pt-2 border-t border-slate-800/80">
                      Subject: {step.subject}
                    </div>
                  )}

                  <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-800/80">
                    {step.message}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
