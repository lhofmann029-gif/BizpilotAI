import { ArrowRight, Check, Play } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface WelcomeLandingPageProps {
  onSignIn: () => void;
  onStartFree: () => void;
  onTrySample: () => void;
}

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Enter your business once',
    description:
      'Add your business name, city, services, pricing, and brand voice in under a minute so every output sounds like you.',
  },
  {
    number: '02',
    title: 'Pick any AI tool',
    description:
      'Turn raw video clips into Reels hooks, draft Google review replies, build pricing tiers, write follow-ups, or design promo flyers.',
  },
  {
    number: '03',
    title: 'Copy, download, or print in seconds',
    description:
      'Post ready captions, share scannable QR codes, export PNG flyers, or print clean PDF quotes and invoices right from one place.',
  },
];

const FREE_FEATURES = [
  '5 AI generations every month across all core tools',
  'Reels & Social Engine, Review Responder & Follow-Up Writer',
  'Local Promo Copy & live QR Code generator (unlimited)',
  'Profit Margin Calculator & Team SOP Checklists',
  'Saved Vault with automatic cloud sync across devices',
];

const PLUS_FEATURES = [
  'Unlimited AI generations & video Reels hook analysis',
  'Promo Flyer & Social Graphic Studio with PNG export',
  'Printable PDF Quote, Estimate & Invoice Builder',
  '1-Click AI Refine (Shorter, Persuasive, Luxury, Spanish)',
  'Multi-Brand Switcher for up to 3 local businesses',
];

export function WelcomeLandingPage({
  onSignIn,
  onStartFree,
  onTrySample,
}: WelcomeLandingPageProps) {
  return (
    <div className="relative z-10 min-h-screen flex flex-col text-slate-50">
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 h-20 flex items-center justify-between gap-4 sm:gap-8">
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-lg"
        >
          <BrandLogo
            sizeClass="w-10 h-10"
            className="border-emerald-400/45 shadow-[0_0_22px_rgba(52,211,153,0.42)] group-hover:shadow-[0_0_28px_rgba(52,211,153,0.6)] transition-shadow duration-200"
          />
          <span className="font-display text-lg font-bold tracking-tight text-white">
            BizPilot AI
          </span>
        </a>

        <nav
          aria-label="Landing navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          <a
            href="#how-it-works"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="#plans"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Plans
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[40px] px-3 sm:px-4 text-sm font-medium text-slate-200 hover:text-white rounded-lg transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={onStartFree}
            className="min-h-[40px] px-3.5 sm:px-5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer shadow-[0_0_24px_rgba(52,211,153,0.28)]"
          >
            Get Started Free
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Center Hero */}
        <section className="pt-12 sm:pt-18 lg:pt-24 pb-16 sm:pb-20 text-center flex flex-col items-center">
          <div className="relative mb-7 inline-flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-2xl bg-emerald-400/20 blur-2xl scale-150 pointer-events-none"
            />
            <BrandLogo
              sizeClass="w-16 h-16 sm:w-20 sm:h-20"
              className="relative rounded-2xl border-emerald-400/45 shadow-[0_0_32px_rgba(52,211,153,0.42)]"
            />
          </div>

          <h1 className="font-display font-bold tracking-tight text-white max-w-4xl text-[clamp(2.15rem,4.4vw,3.75rem)] leading-[1.08] [text-wrap:balance]">
            Your All-in-One AI Command Center for Small Business Growth
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-300/95 max-w-2xl leading-relaxed [text-wrap:balance]">
            Turn raw videos into viral Reels, reply to Google reviews, price your services for max profit, and generate PDF invoices—all tailored to your exact business.
          </p>

          <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onStartFree}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm sm:text-base font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 whitespace-nowrap cursor-pointer shadow-[0_8px_32px_rgba(16,185,129,0.28)]"
            >
              <span>Start Free (5 Monthly Credits)</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onTrySample}
              className="min-h-[52px] inline-flex items-center justify-center gap-2 px-7 py-3.5 text-sm sm:text-base font-semibold text-slate-100 bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-emerald-400/40 rounded-xl transition-all duration-200 whitespace-nowrap cursor-pointer backdrop-blur-md"
            >
              <Play className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Try Live Sample Workspace</span>
            </button>
          </div>

          <p className="mt-5 text-xs sm:text-[13px] text-slate-400 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
            <span>No credit card required</span>
            <span aria-hidden="true">·</span>
            <span>Preview with Demo: Apex Auto Detailing</span>
            <span aria-hidden="true">·</span>
            <span>Syncs across phone &amp; laptop</span>
          </p>
        </section>

        {/* How It Works — Clean 3-Card Row */}
        <section
          id="how-it-works"
          aria-labelledby="how-it-works-heading"
          className="py-12 sm:py-16 border-t border-white/10"
        >
          <div className="max-w-xl mb-8 sm:mb-10">
            <h2
              id="how-it-works-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white"
            >
              How It Works
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300/90 leading-relaxed">
              Built for busy owners who want ready-to-use marketing, pricing, and customer replies without prompt engineering.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <article
                key={step.number}
                className="rounded-2xl p-6 bg-[#071329]/75 backdrop-blur-md border border-slate-700/60 hover:border-emerald-400/35 transition-colors duration-200 flex flex-col"
              >
                <span className="font-mono text-sm font-semibold text-emerald-400 tabular-nums">
                  {step.number}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-slate-300/90 leading-relaxed">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Free vs. BizPilot Plus ($10/mo) Comparison */}
        <section
          id="plans"
          aria-labelledby="plans-heading"
          className="py-12 sm:py-16 border-t border-white/10"
        >
          <div className="max-w-xl mb-8 sm:mb-10">
            <h2
              id="plans-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white"
            >
              Simple, Honest Pricing
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300/90 leading-relaxed">
              Start free with 5 monthly AI credits, and upgrade only when you want unlimited tools, flyers, and PDF invoices.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-700/70 bg-[#071329]/80 backdrop-blur-md overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-700/70">
            {/* Free Column */}
            <div className="p-6 sm:p-8 flex flex-col justify-between gap-8">
              <div>
                <h3 className="font-display text-xl font-bold text-white">Free</h3>
                <p className="mt-1 text-sm text-slate-400">
                  For trying BizPilot AI with your own business
                </p>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold text-white tabular-nums">
                    $0
                  </span>
                  <span className="text-sm text-slate-400">/ month</span>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-slate-200">
                  {FREE_FEATURES.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onStartFree}
                className="w-full min-h-[46px] inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-white bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 rounded-xl transition-all duration-200 cursor-pointer"
              >
                Start Free
              </button>
            </div>

            {/* BizPilot Plus Column */}
            <div className="p-6 sm:p-8 bg-emerald-500/[0.06] flex flex-col justify-between gap-8">
              <div>
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-xl font-bold text-white">
                    BizPilot Plus
                  </h3>
                  <span className="text-xs font-semibold text-emerald-300">
                    Full Access
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-300/90">
                  For owners running weekly marketing, promos &amp; quotes
                </p>

                <div className="mt-5 flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold text-white tabular-nums">
                    $10
                  </span>
                  <span className="text-sm text-slate-300">/ month · Cancel anytime</span>
                </div>

                <ul className="mt-6 space-y-3 text-sm text-slate-100">
                  {PLUS_FEATURES.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={onStartFree}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 cursor-pointer"
              >
                <span>Get Started Free — Upgrade Anytime</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex items-center gap-2.5">
          <BrandLogo sizeClass="w-7 h-7" className="rounded-lg" />
          <span className="font-semibold text-slate-200">BizPilot AI</span>
          <span aria-hidden="true">·</span>
          <span>Small Business AI Command Center</span>
        </div>

        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={onTrySample}
            className="hover:text-emerald-300 transition-colors cursor-pointer"
          >
            Live Sample
          </button>
          <button
            type="button"
            onClick={onSignIn}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={onStartFree}
            className="hover:text-emerald-300 transition-colors cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </footer>
    </div>
  );
}
