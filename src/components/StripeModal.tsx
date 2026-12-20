import { Check, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface StripeModalProps {
  isOpen: boolean;
  reason: 'credits_exhausted' | 'plus_feature' | 'upgrade';
  featureLabel?: string;
  userEmail?: string | null;
  stripePaymentLink: string;
  onClose: () => void;
  onOpenSignIn: () => void;
}

export function StripeModal({
  isOpen,
  reason,
  featureLabel,
  userEmail,
  stripePaymentLink,
  onClose,
  onOpenSignIn,
}: StripeModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="stripe-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-card rounded-2xl w-[95vw] sm:w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-slate-900 dark:bg-[#061226]/95 border-b border-emerald-500/20 text-slate-50 px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo sizeClass="w-10 h-10" />
            <div className="min-w-0">
              <p className="text-xs font-medium text-emerald-400">
                {reason === 'credits_exhausted'
                  ? '0 / 5 Monthly Credits Remaining'
                  : reason === 'plus_feature' && featureLabel
                    ? `Included with Plus · ${featureLabel}`
                    : 'BizPilot Plus Membership'}
              </p>
              <h2 id="stripe-modal-title" className="text-lg font-bold mt-0.5 text-slate-50">
                BizPilot Plus — $10/month
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upgrade modal"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center -mr-1.5 text-slate-400 hover:text-white rounded-lg transition-all duration-200 ease-out cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {userEmail && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              Attaching Plus membership permanently to{' '}
              <strong className="font-semibold">{userEmail}</strong>
            </div>
          )}

          <ul className="space-y-3 text-sm text-slate-800 dark:text-slate-200">
            {[
              'Unlimited AI generations & video Reels hook analysis',
              'Promo Flyer & Social Graphic Studio with PNG export',
              'Instant Quote, Invoice & Estimate PDF Builder',
              'Multi-Brand Switcher (up to 3 local businesses)',
              '1-Click Refine (Shorter, Persuasive, Luxury, Spanish)',
              'Automatic Cloud Sync across all your devices',
            ].map((benefit) => (
              <li key={benefit} className="flex items-start gap-2.5">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2.5 pt-1">
            {userEmail ? (
              <a
                href={stripePaymentLink}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 ease-out shadow-sm"
              >
                <span>Continue to Checkout — $10/month</span>
                <ExternalLink className="w-4 h-4 opacity-80 shrink-0" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSignIn();
                }}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 ease-out shadow-sm cursor-pointer"
              >
                <span>Create Account to Continue — $10/month</span>
              </button>
            )}

            <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Secure Stripe Checkout · Cancel anytime</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSignIn();
              }}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 transition-colors cursor-pointer"
            >
              {userEmail ? 'Switch Account' : 'Already subscribed? Sign In to restore Plus'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
