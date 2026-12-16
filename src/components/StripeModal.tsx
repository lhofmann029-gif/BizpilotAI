import { useState } from 'react';
import { Check, ExternalLink, Lock, ShieldCheck, X } from 'lucide-react';
import type { ToolId } from '../types';

interface StripeModalProps {
  isOpen: boolean;
  lockedToolId?: ToolId;
  lockedFeatureName?: string;
  stripePaymentLink: string;
  proAccessCode: string;
  onClose: () => void;
  onUnlockSuccess: () => void;
}

const TOOL_PREVIEW_COPY: Record<
  string,
  {
    headline: string;
    description: string;
    highlights: string[];
  }
> = {
  followup: {
    headline: 'Lead Follow-Up & Cold Outreach Sequences',
    description:
      'Turn unpaid quotes, missed appointments, and quiet past clients back into booked revenue with automated 5-step SMS, Email, and DM sequences tailored to your pricing and tone.',
    highlights: [
      'Unpaid quote recovery & estimate check-ins that never sound pushy',
      'No-show rebooking & past-client win-back campaigns in seconds',
      'Ready-to-send SMS (under 320 chars), Email subject + body, and DMs',
    ],
  },
  ads: {
    headline: 'Website, Ad & Offer Copywriter',
    description:
      'Launch high-converting local Facebook & Instagram ads, landing page hero headlines, and seasonal promo offers built directly from your saved services.',
    highlights: [
      '3 distinct Meta Ad angles with primary text, headline, and CTA',
      '3 conversion-focused website headlines & subheadlines',
      '2 seasonal promo offers with clear terms and booking urgency',
    ],
  },
  sop: {
    headline: 'Staff SOP & Training Checklist Builder',
    description:
      'Standardize daily operations across your team with printable opening/closing checklists, word-for-word front-desk phone scripts, and complaint-handling playbooks.',
    highlights: [
      'Chronological 6–10 step checklists with verification criteria',
      'Word-for-word phone, booking, and de-escalation scripts for staff',
      'One-click clean print layout for clipboards and employee binders',
    ],
  },
  prompt: {
    headline: 'Master AI Prompt Architect',
    description:
      'Build precision prompts pre-loaded with your Business Profile—using XML tags for Claude or structured system directives for ChatGPT and Gemini.',
    highlights: [
      'Authentic <role>, <business_context>, and <output_format> XML for Claude',
      'Structured Markdown system prompts for ChatGPT and Gemini',
      'Zero re-typing of your business services, city, or tone',
    ],
  },
  vault: {
    headline: 'Saved Vault & Markdown Export',
    description:
      'Bookmark your best social posts, Google review replies, follow-up scripts, SOPs, and prompts in one searchable library you can export anytime.',
    highlights: [
      'Save unlimited outputs from all 6 tools in one click',
      'Filter instantly by tool category or keyword search',
      'One-click Markdown (.md) export for your team or agency',
    ],
  },
};

export function StripeModal({
  isOpen,
  lockedToolId,
  lockedFeatureName,
  stripePaymentLink,
  proAccessCode,
  onClose,
  onUnlockSuccess,
}: StripeModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  if (!isOpen) return null;

  const preview = (lockedToolId && TOOL_PREVIEW_COPY[lockedToolId]) || {
    headline: lockedFeatureName || 'BizPilot AI Pro Workspace',
    description:
      'Unlock all 4 advanced operations & growth tools plus unlimited Saved Vault storage alongside your free Social Engine and Google Review Responder.',
    highlights: [
      'Lead Follow-Up & Cold Outreach Sequences (SMS, Email & DM)',
      'Website, Ad & Offer Copywriter + Printable Staff SOP Builder',
      'Master AI Prompt Architect (Claude XML, ChatGPT & Gemini) + Saved Vault',
    ],
  };

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setCodeError('Please enter your Pro access code.');
      return;
    }
    if (cleaned === proAccessCode.trim().toUpperCase()) {
      setCodeError(null);
      setCodeInput('');
      onUnlockSuccess();
    } else {
      setCodeError('Access code not recognized. Please check your receipt or try again.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stripe-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl">
        <div className="bg-slate-900 text-white px-6 py-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-400">
              Pro Feature Preview · $10/month
            </p>
            <h2 id="stripe-modal-title" className="text-xl font-bold mt-1">
              {preview.headline}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-slate-600 leading-relaxed">{preview.description}</p>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800">
              Included when you upgrade to Pro:
            </div>
            <ul className="space-y-2 text-sm text-slate-700">
              {preview.highlights.map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2.5">
            <a
              href={stripePaymentLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors whitespace-nowrap"
            >
              <Lock className="w-4 h-4" />
              <span>Unlock All 6 Tools — $10/month</span>
              <ExternalLink className="w-4 h-4 opacity-80" />
            </a>
            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Secure Stripe Checkout · Tools 1 & 2 always stay free</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <form onSubmit={handleCodeSubmit} className="space-y-2.5">
              <label
                htmlFor="pro-access-code"
                className="block text-xs font-semibold text-slate-700"
              >
                Already subscribed? Enter Access Code
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="pro-access-code"
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value);
                    if (codeError) setCodeError(null);
                  }}
                  placeholder="Enter access code"
                  className="flex-1 px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Unlock Pro
                </button>
              </div>
              {codeError && (
                <p role="alert" className="text-xs text-red-600">
                  {codeError}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
