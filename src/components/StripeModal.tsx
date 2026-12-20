import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ExternalLink,
  HardDriveUpload,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface StripeModalProps {
  isOpen: boolean;
  reason: 'credits_exhausted' | 'plus_feature' | 'upgrade';
  featureLabel?: string;
  initialView?: 'checkout' | 'restore';
  stripePaymentLink: string;
  onClose: () => void;
  onRestoreByEmail: (email: string) => void;
  onOpenBackupRestore: () => void;
}

export function StripeModal({
  isOpen,
  reason,
  featureLabel,
  initialView = 'checkout',
  stripePaymentLink,
  onClose,
  onRestoreByEmail,
  onOpenBackupRestore,
}: StripeModalProps) {
  const [view, setView] = useState<'checkout' | 'restore'>(initialView);
  const [emailInput, setEmailInput] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setView(initialView);
      setEmailError(null);
    }
  }, [isOpen, initialView]);

  if (!isOpen) return null;

  const handleRestoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = String(emailInput || '').trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setEmailError('Please enter the valid email address used at Stripe checkout.');
      return;
    }
    setEmailError(null);
    setEmailInput('');
    onRestoreByEmail(cleaned);
  };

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
                {view === 'restore'
                  ? 'Returning Subscriber'
                  : reason === 'credits_exhausted'
                    ? '0 / 5 Monthly Credits Remaining'
                    : reason === 'plus_feature' && featureLabel
                      ? `Included with Plus · ${featureLabel}`
                      : 'BizPilot Plus Membership'}
              </p>
              <h2 id="stripe-modal-title" className="text-lg font-bold mt-0.5 text-slate-50">
                {view === 'restore'
                  ? 'Restore Purchase / Sign In'
                  : 'BizPilot Plus — $10/month'}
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

        {view === 'checkout' ? (
          <div className="p-5 sm:p-6 space-y-5">
            <ul className="space-y-3 text-sm text-slate-800 dark:text-slate-200">
              {[
                'Unlimited AI generations & video Reels hook analysis',
                'Promo Flyer & Social Graphic Studio with PNG export',
                'Instant Quote, Invoice & Estimate PDF Builder',
                'Multi-Brand Switcher (up to 3 local businesses)',
                '1-Click Refine (Shorter, Persuasive, Luxury, Spanish)',
              ].map((benefit) => (
                <li key={benefit} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 pt-1">
              <a
                href={stripePaymentLink}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 ease-out shadow-sm"
              >
                <span>Continue to Checkout — $10/month</span>
                <ExternalLink className="w-4 h-4 opacity-80 shrink-0" />
              </a>

              <div className="flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Secure Stripe Checkout · Cancel anytime</span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setView('restore');
                  setEmailError(null);
                }}
                className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 transition-colors cursor-pointer"
              >
                Restore Purchase / Sign In
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-5">
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Enter the email address you used at Stripe checkout to restore your BizPilot Plus access on this browser.
            </p>

            <form onSubmit={handleRestoreSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="restore-email"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Checkout Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="restore-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      if (emailError) setEmailError(null);
                    }}
                    placeholder="you@yourbusiness.com"
                    autoFocus
                    className="w-full min-h-[44px] pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/85 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                  />
                </div>
                {emailError && (
                  <p role="alert" className="text-xs text-red-600 dark:text-red-400 mt-1.5">
                    {emailError}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 ease-out cursor-pointer"
              >
                Restore Plus Membership
              </button>
            </form>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setView('checkout')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Checkout
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBackupRestore();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                <HardDriveUpload className="w-3.5 h-3.5" />
                Restore from Backup File
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
