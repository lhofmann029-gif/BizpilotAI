import { useState } from 'react';
import { Check, ExternalLink, Lock, ShieldCheck, X } from 'lucide-react';

interface StripeModalProps {
  isOpen: boolean;
  reason: 'credits_exhausted' | 'upgrade';
  stripePaymentLink: string;
  proAccessCode: string;
  onClose: () => void;
  onUnlockSuccess: () => void;
}

export function StripeModal({
  isOpen,
  reason,
  stripePaymentLink,
  proAccessCode,
  onClose,
  onUnlockSuccess,
}: StripeModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  if (!isOpen) return null;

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#040b18]/80 backdrop-blur-sm"
    >
      <div className="glass-card rounded-2xl max-w-lg w-full overflow-hidden">
        <div className="bg-[#061226]/90 border-b border-emerald-500/20 text-slate-50 px-6 py-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-400">
              {reason === 'credits_exhausted'
                ? '0 / 5 Monthly Free Credits Remaining'
                : 'BizPilot AI Pro Membership'}
            </p>
            <h2 id="stripe-modal-title" className="text-xl font-bold mt-1 text-slate-50">
              Upgrade to Unlimited — $10/month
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
          <p className="text-sm text-slate-300 leading-relaxed">
            {reason === 'credits_exhausted'
              ? 'You have used all 5 of your free monthly credits. Upgrade to Unlimited for $10/month for unrestricted generations across all 6 business tools and Reels video analysis—or wait until the 1st of next month when your 5 free credits reset.'
              : 'Get unlimited monthly AI credits across all 6 universal business tools, including Reels video analysis, 30-day calendars, customer review replies, follow-up outreach, ad copy packs, team SOPs, and Master AI Prompts.'}
          </p>

          <ul className="space-y-2.5 text-sm text-slate-200">
            {[
              'Unlimited AI generations & Reels/TikTok video analysis every month',
              'Full access to all 6 marketing & operations tools + Saved Vault',
              'Automatic My Business Setup personalization across every output',
              'Cancel anytime in one click · No contracts or hidden fees',
            ].map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2.5">
            <a
              href={stripePaymentLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-colors whitespace-nowrap"
            >
              <Lock className="w-4 h-4" />
              <span>Subscribe with Stripe — $10/month</span>
              <ExternalLink className="w-4 h-4 opacity-80" />
            </a>
            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Secure Stripe Checkout · Instant Pro activation</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-700/70">
            <form onSubmit={handleCodeSubmit} className="space-y-2.5">
              <label
                htmlFor="pro-access-code"
                className="block text-xs font-semibold text-slate-200"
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
                  className="flex-1 px-3.5 py-2 text-sm font-mono text-slate-100 bg-[#040b18]/85 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Unlock Pro
                </button>
              </div>
              {codeError && (
                <p role="alert" className="text-xs text-red-400">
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
