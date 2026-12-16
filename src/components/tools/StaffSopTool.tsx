import { useState } from 'react';
import { ClipboardCheck, Loader2, Printer } from 'lucide-react';
import type { BusinessProfile, StaffSopResult, VaultCategory } from '../../types';
import { generateToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';

interface StaffSopToolProps {
  profile: BusinessProfile;
  onBeforeGenerate: () => boolean;
  onGenerationSuccess: () => void;
  onSaveToVault: (item: {
    category: VaultCategory;
    title: string;
    subtitle: string;
    content: string;
  }) => void;
}

const SOP_TYPES = [
  'Opening & Closing Checklist',
  'Front-Desk Phone & Booking Script',
  'Complaint & Refund Handling SOP',
  'New Client Onboarding Flow',
  'Weekly Inventory & Hygiene Audit',
];

export function StaffSopTool({
  profile,
  onBeforeGenerate,
  onGenerationSuccess,
  onSaveToVault,
}: StaffSopToolProps) {
  const [sopType, setSopType] = useState(SOP_TYPES[0]);
  const [customNotes, setCustomNotes] = useState('');
  const [loading, setLoading] = useState(false);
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
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 no-print">
        <div className="pb-5 border-b border-slate-100">
          <h2 className="text-xl font-bold text-slate-900">
            Staff SOP & Training Checklist Builder
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Create printable checklists, front-desk scripts, and complaint SOPs for{' '}
            <span className="font-medium text-slate-800">{profile.businessName}</span>.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              SOP Template Type
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {SOP_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSopType(type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sopType === type
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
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
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              House Rules, Booking Software, or Specific Requirements (Optional)
            </label>
            <textarea
              id="sop-notes"
              rows={3}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
              placeholder="e.g. Answer phones within 3 rings, collect a $50 deposit on new appointments, sanitize treatment rooms between every client."
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building Staff SOP...
                </>
              ) : (
                <>
                  <ClipboardCheck className="w-4 h-4" />
                  Build Printable SOP & Checklist
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-5 py-4 text-sm"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 animate-pulse">
          <div className="h-6 w-64 bg-slate-200 rounded" />
          <div className="h-4 w-full bg-slate-100 rounded" />
          <div className="h-40 w-full bg-slate-100 rounded" />
        </div>
      )}

      {!loading && result && (
        <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-emerald-700">{result.roleOwner}</span>
                <span aria-hidden="true">·</span>
                <span>Est. {result.estimatedTime}</span>
                <span aria-hidden="true">·</span>
                <span>{profile.businessName}</span>
              </div>
              <h3 className="text-xl font-bold text-slate-900 mt-1">{result.title}</h3>
              <p className="text-sm text-slate-600 mt-1.5 max-w-3xl">{result.purpose}</p>
            </div>

            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
            <h4 className="text-sm font-bold text-slate-900">Step-by-Step Checklist</h4>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {result.checklist.map((step) => (
                <div key={step.stepNumber} className="p-4 flex items-start gap-3.5">
                  <div className="w-6 h-6 rounded border border-slate-300 bg-slate-50 text-xs font-mono font-semibold text-slate-700 flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {step.stepNumber}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-900">{step.action}</div>
                    <p className="text-sm text-slate-600 leading-relaxed">{step.detail}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold text-slate-700">Verification: </span>
                      {step.verifyCriteria}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {result.scripts?.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h4 className="text-sm font-bold text-slate-900">Word-for-Word Staff Scripts</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.scripts.map((sc, idx) => (
                  <div
                    key={idx}
                    className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
                  >
                    <div className="text-xs font-semibold text-slate-800">{sc.situation}</div>
                    <p className="text-sm text-slate-700 italic leading-relaxed">
                      “{sc.scriptText}”
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.qualityStandards?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <h4 className="text-sm font-bold text-slate-900">Team Quality Standards</h4>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-slate-700">
                {result.qualityStandards.map((std, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-600 font-bold" aria-hidden="true">
                      ✓
                    </span>
                    <span>{std}</span>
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
