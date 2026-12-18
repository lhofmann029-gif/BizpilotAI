import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Check,
  DollarSign,
  Loader2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  BusinessProfile,
  PricingStrategyResult,
  RefineMode,
  VaultCategory,
} from '../../types';
import { generateToolOutput, refineToolOutput } from '../../utils/api';
import {
  readStorageJson,
  STORAGE_KEYS,
  writeStorageJson,
  type PricingDraft,
} from '../../utils/storage';
import { CopySaveActions } from '../CopySaveActions';
import { RefineBar } from '../RefineBar';

interface PricingStrategistToolProps {
  profile: BusinessProfile;
  isPro: boolean;
  draftRevision?: number;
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

function parseOfferingNames(servicesText: string): string[] {
  if (!servicesText.trim()) return [];
  return servicesText
    .split(',')
    .map((chunk) => chunk.replace(/\([^)]*\)/g, '').trim())
    .filter(Boolean)
    .slice(0, 4);
}

function formatMoney(value: number): string {
  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function PricingStrategistTool({
  profile,
  isPro,
  draftRevision = 0,
  onBeforeGenerate,
  onGenerationSuccess,
  onRequireUpgrade,
  onSaveToVault,
}: PricingStrategistToolProps) {
  const hasMountedRef = useRef(false);
  const savedDraft = readStorageJson<PricingDraft | null>(STORAGE_KEYS.draftPricing, null);

  const quickOfferings = useMemo(
    () => parseOfferingNames(profile.servicesAndPricing),
    [profile.servicesAndPricing]
  );

  const [serviceName, setServiceName] = useState<string>(
    savedDraft?.serviceName ?? (quickOfferings[0] || '')
  );
  const [directCost, setDirectCost] = useState<number>(savedDraft?.directCost ?? 35);
  const [hoursRequired, setHoursRequired] = useState<number>(savedDraft?.hoursRequired ?? 1.5);
  const [hourlyRate, setHourlyRate] = useState<number>(savedDraft?.hourlyRate ?? 65);
  const [desiredMargin, setDesiredMargin] = useState<number>(savedDraft?.desiredMargin ?? 45);

  const [loading, setLoading] = useState(false);
  const [refiningMode, setRefiningMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PricingStrategyResult | null>(null);

  // Reload draft if user restores a backup file
  useEffect(() => {
    if (draftRevision === 0) return;
    const restored = readStorageJson<PricingDraft | null>(STORAGE_KEYS.draftPricing, null);
    if (restored) {
      setServiceName(restored.serviceName ?? '');
      setDirectCost(Number(restored.directCost ?? 35));
      setHoursRequired(Number(restored.hoursRequired ?? 1.5));
      setHourlyRate(Number(restored.hourlyRate ?? 65));
      setDesiredMargin(Number(restored.desiredMargin ?? 45));
    }
  }, [draftRevision]);

  // Auto-save calculator inputs in localStorage on every keystroke/slider move
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const draftToSave: PricingDraft = {
      serviceName,
      directCost,
      hoursRequired,
      hourlyRate,
      desiredMargin,
    };
    writeStorageJson(STORAGE_KEYS.draftPricing, draftToSave, true);
  }, [serviceName, directCost, hoursRequired, hourlyRate, desiredMargin]);

  // Live Margin Calculations
  const safeDirectCost = Math.max(0, Number.isFinite(directCost) ? directCost : 0);
  const safeHours = Math.max(0, Number.isFinite(hoursRequired) ? hoursRequired : 0);
  const safeHourlyRate = Math.max(0, Number.isFinite(hourlyRate) ? hourlyRate : 0);
  const clampedMargin = Math.min(80, Math.max(10, Math.round(desiredMargin)));

  const laborCost = safeHours * safeHourlyRate;
  const totalCost = safeDirectCost + laborCost;
  const breakEvenPrice = totalCost;
  const recommendedPrice = totalCost > 0 ? totalCost / (1 - clampedMargin / 100) : 0;
  const netProfitDollars = Math.max(0, recommendedPrice - totalCost);
  const netProfitMarginPct =
    recommendedPrice > 0 ? (netProfitDollars / recommendedPrice) * 100 : 0;

  // Stacked breakdown percentages (of Recommended Retail Price)
  const suppliesPct = recommendedPrice > 0 ? (safeDirectCost / recommendedPrice) * 100 : 0;
  const laborPct = recommendedPrice > 0 ? (laborCost / recommendedPrice) * 100 : 0;
  const profitPct = recommendedPrice > 0 ? (netProfitDollars / recommendedPrice) * 100 : 0;

  const handleGenerateStrategy = async () => {
    const effectiveName = serviceName.trim() || quickOfferings[0] || profile.industry.trim();
    if (!effectiveName) {
      setError('Enter a Service / Product Name above before generating your AI Pricing Strategy.');
      return;
    }
    if (totalCost <= 0) {
      setError('Enter Direct Cost or Hours × Hourly Rate above so the AI can price your margin.');
      return;
    }
    if (!onBeforeGenerate()) return;

    setLoading(true);
    setError(null);
    try {
      const data = await generateToolOutput<PricingStrategyResult>('pricing', profile, {
        serviceName: effectiveName,
        directCost: safeDirectCost,
        hoursRequired: safeHours,
        hourlyRate: safeHourlyRate,
        desiredMargin: clampedMargin,
        totalCost,
        recommendedPrice,
        netProfitDollars,
      });
      setResult(data);
      onGenerationSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate pricing strategy.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefine = async (refineMode: RefineMode) => {
    if (!result) return;
    setRefiningMode(refineMode);
    setError(null);
    try {
      const updated = await refineToolOutput<PricingStrategyResult>(
        'pricing',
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

  const buildFullStrategyText = (strategy: PricingStrategyResult): string => {
    const tiersText = strategy.threeTierMenu
      .map(
        (t) =>
          `${t.tierLabel} — ${t.packageName} (${t.price})\n${t.tagline}\n${t.features
            .map((f) => `  • ${f}`)
            .join('\n')}\nMargin note: ${t.marginNote}`
      )
      .join('\n\n');

    const upsellsText = strategy.upsellIdeas
      .map((u) => `• ${u.name} (${u.suggestedPrice}) — ${u.pitchLine}`)
      .join('\n');

    return `${serviceName.trim() || 'Offer'} Pricing Strategy (${profile.businessName.trim() || 'My Business'})\nRecommended Retail: ${formatMoney(
      recommendedPrice
    )} (${clampedMargin}% margin | Net Profit: ${formatMoney(netProfitDollars)})\n\nOVERVIEW\n${
      strategy.strategyOverview
    }\n\n1. GOOD / BETTER / BEST 3-TIER MENU\n${tiersText}\n\n2. PSYCHOLOGICAL CHARM & ANCHOR PRICING\nCharm Price: ${
      strategy.charmAndAnchorPricing.recommendedCharmPrice
    }\nAnchor Tactic: ${strategy.charmAndAnchorPricing.anchorStrategy}\nWhy It Works: ${
      strategy.charmAndAnchorPricing.whyItWorks
    }\n\n3. HIGH-MARGIN CHECKOUT UPSELLS\n${upsellsText}\n\n4. WORD-FOR-WORD PRICE EXPLANATION SCRIPT\n"${
      strategy.priceExplanationScript
    }"`;
  };

  const bizDisplay = profile.businessName.trim() || 'your business';

  return (
    <div className="space-y-6 animate-enter">
      {/* Section 1: Interactive Profit & Margin Calculator (100% Free, Zero Credits) */}
      <div className="glass-card rounded-xl p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800/80">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Smart Pricing &amp; Profit Strategist
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Dial in healthy margins with the live calculator (always free), then build an AI 3-tier pricing playbook strictly for{' '}
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                {bizDisplay}
              </span>
              .
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
            <Calculator className="w-3.5 h-3.5" />
            Live Margin Calculator · Free
          </span>
        </div>

        {/* Inputs + Live Output Grid */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Calculator Inputs */}
          <div className="xl:col-span-6 space-y-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="pricing-service-name"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Service / Product Name
                </label>
                {quickOfferings.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    {quickOfferings.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setServiceName(item)}
                        className="min-h-[36px] sm:min-h-[28px] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-800 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 rounded transition-all duration-200 ease-out cursor-pointer"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <input
                id="pricing-service-name"
                type="text"
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                placeholder={
                  quickOfferings[0]
                    ? `e.g., ${quickOfferings[0]}`
                    : `Enter a service or product offered by ${bizDisplay}`
                }
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="pricing-direct-cost"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Direct Cost / Supplies ($)
                </label>
                <input
                  id="pricing-direct-cost"
                  type="number"
                  min={0}
                  step="1"
                  value={directCost}
                  onChange={(e) => setDirectCost(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="pricing-hours"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Hours Required
                </label>
                <input
                  id="pricing-hours"
                  type="number"
                  min={0}
                  step="0.25"
                  value={hoursRequired}
                  onChange={(e) => setHoursRequired(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="pricing-hourly-rate"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Target Hourly Rate ($)
                </label>
                <input
                  id="pricing-hourly-rate"
                  type="number"
                  min={0}
                  step="5"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Desired Profit Margin Slider (10% to 80%) */}
            <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-[#040b18]/75 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pricing-margin-slider"
                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Desired Profit Margin (%)
                </label>
                <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {clampedMargin}%
                </span>
              </div>
              <input
                id="pricing-margin-slider"
                type="range"
                min={10}
                max={80}
                step={1}
                value={clampedMargin}
                onChange={(e) => setDesiredMargin(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                <span>10% Lean</span>
                <span>45% Healthy</span>
                <span>80% Premium</span>
              </div>
            </div>
          </div>

          {/* Right: Live Output Cards + Visual Profit-Breakdown Bar */}
          <div className="xl:col-span-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* (a) Total Cost to Deliver */}
              <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-[#040b18]/75 border border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Cost to Deliver
                </div>
                <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  {formatMoney(totalCost)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                  {formatMoney(safeDirectCost)} supplies + {formatMoney(laborCost)} labor
                </div>
              </div>

              {/* (b) Break-Even Minimum Price */}
              <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-[#040b18]/75 border border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Break-Even Minimum Price
                </div>
                <div className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                  {formatMoney(breakEvenPrice)}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  0% profit floor — never price below this
                </div>
              </div>

              {/* (c) Recommended Retail Price */}
              <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-500/40">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Recommended Retail Price
                </div>
                <div className="text-2xl font-extrabold font-mono text-slate-950 dark:text-white mt-1 tabular-nums">
                  {formatMoney(recommendedPrice)}
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-200/80 mt-1">
                  Priced for a {clampedMargin}% profit margin
                </div>
              </div>

              {/* (d) Net Profit Per Sale ($ and %) */}
              <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-500/40">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Net Profit Per Sale
                </div>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {formatMoney(netProfitDollars)}
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    ({netProfitMarginPct.toFixed(0)}%)
                  </span>
                </div>
                <div className="text-[11px] text-emerald-800 dark:text-emerald-200/80 mt-1">
                  Pure profit kept after supplies &amp; labor
                </div>
              </div>
            </div>

            {/* Visual Profit-Breakdown Bar */}
            <div className="p-4 rounded-xl bg-slate-50/90 dark:bg-[#040b18]/75 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                <span>Sale Price Breakdown</span>
                <span className="font-mono tabular-nums">{formatMoney(recommendedPrice)}</span>
              </div>

              <div className="w-full h-3.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800 flex">
                {recommendedPrice > 0 ? (
                  <>
                    <div
                      className="h-full bg-slate-500 transition-all duration-300 ease-out"
                      style={{ width: `${suppliesPct}%` }}
                      title={`Supplies: ${suppliesPct.toFixed(1)}%`}
                    />
                    <div
                      className="h-full bg-sky-500 transition-all duration-300 ease-out"
                      style={{ width: `${laborPct}%` }}
                      title={`Labor: ${laborPct.toFixed(1)}%`}
                    />
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300 ease-out"
                      style={{ width: `${profitPct}%` }}
                      title={`Net Profit: ${profitPct.toFixed(1)}%`}
                    />
                  </>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
                  Supplies: {suppliesPct.toFixed(0)}% ({formatMoney(safeDirectCost)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                  Labor: {laborPct.toFixed(0)}% ({formatMoney(laborCost)})
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Net Profit: {profitPct.toFixed(0)}% ({formatMoney(netProfitDollars)})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Generate AI Pricing Strategy Action Bar */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            {isPro ? (
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                BizPilot Plus Active — Unlimited AI 3-Tier Package &amp; Pricing Playbooks
              </span>
            ) : (
              <span>
                Turn these numbers into a 3-Tier Good/Better/Best Menu &amp; Script (uses 1 monthly credit).
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGenerateStrategy}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building AI Pricing Strategy...
              </>
            ) : (
              <>
                <TrendingUp className="w-4 h-4" />
                Generate AI Pricing Strategy
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-200 rounded-xl px-5 py-4 text-sm animate-enter"
        >
          {error}
        </div>
      )}

      {/* Shimmer Loading State */}
      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-enter">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="glass-card rounded-xl p-5 space-y-3">
              <div className="h-4 w-32 rounded shimmer-line" />
              <div className="h-7 w-24 rounded shimmer-line" />
              <div className="h-28 w-full rounded shimmer-line" />
            </div>
          ))}
        </div>
      )}

      {/* Section 2: AI Pricing Tactics & 3-Tier Package Output */}
      {!loading && result && (
        <div className="space-y-6 animate-enter">
          {/* Strategy Summary + Full Save/Copy */}
          <div className="glass-card rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-3xl">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Tailored Profit Playbook · {bizDisplay}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {result.strategyOverview}
              </p>
            </div>
            <CopySaveActions
              copyText={buildFullStrategyText(result)}
              copyLabel="Copy Full Strategy"
              vaultCategory="Pricing & Profit"
              vaultTitle={`Pricing Strategy: ${serviceName.trim() || 'Core Offer'}`}
              vaultSubtitle={`${formatMoney(recommendedPrice)} (${clampedMargin}% margin) · ${bizDisplay}`}
              onSaveToVault={onSaveToVault}
            />
          </div>

          {/* 1. Good / Better / Best 3-Tier Menu */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                1. Good / Better / Best 3-Tier Menu
              </h3>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {result.threeTierMenu.map((tier, idx) => {
                const isAnchor =
                  tier.tierLabel.toLowerCase().includes('better') || idx === 1;
                const tierCopy = `${tier.tierLabel}: ${tier.packageName} (${tier.price})\n${tier.tagline}\n${tier.features
                  .map((f) => `- ${f}`)
                  .join('\n')}`;

                return (
                  <article
                    key={idx}
                    className={`glass-card rounded-xl p-5 flex flex-col justify-between gap-4 ${
                      isAnchor
                        ? 'border-emerald-500/60 ring-2 ring-emerald-500/20'
                        : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-bold ${
                            isAnchor
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {tier.tierLabel}
                        </span>
                        {isAnchor && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-bold uppercase tracking-wide">
                            <Sparkles className="w-2.5 h-2.5" />
                            Anchor
                          </span>
                        )}
                      </div>

                      <div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-slate-50">
                          {tier.packageName}
                        </h4>
                        <div className="text-2xl font-extrabold font-mono text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
                          {tier.price}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                          {tier.tagline}
                        </p>
                      </div>

                      <ul className="space-y-1.5 pt-3 border-t border-slate-200 dark:border-slate-800/80 text-sm text-slate-700 dark:text-slate-200">
                        {tier.features.map((feat, fi) => (
                          <li key={fi} className="flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                        {tier.marginNote}
                      </p>
                    </div>

                    <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      <CopySaveActions
                        copyText={tierCopy}
                        copyLabel="Copy Tier"
                        vaultCategory="Pricing & Profit"
                        vaultTitle={`${tier.packageName} (${tier.price})`}
                        vaultSubtitle={`${tier.tierLabel} · ${bizDisplay}`}
                        onSaveToVault={onSaveToVault}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* 2. Psychological Charm & Anchor Pricing + 4. Price Explanation Script */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <article className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>2. Psychological Charm &amp; Anchor Pricing</span>
                </div>
                <div className="text-lg font-extrabold font-mono text-slate-900 dark:text-slate-50">
                  {result.charmAndAnchorPricing.recommendedCharmPrice}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <strong className="text-slate-900 dark:text-white">Anchor Tactic: </strong>
                  {result.charmAndAnchorPricing.anchorStrategy}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  {result.charmAndAnchorPricing.whyItWorks}
                </p>
              </div>
              <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <CopySaveActions
                  copyText={`Charm Price: ${result.charmAndAnchorPricing.recommendedCharmPrice}\nAnchor Strategy: ${result.charmAndAnchorPricing.anchorStrategy}\nWhy It Works: ${result.charmAndAnchorPricing.whyItWorks}`}
                  copyLabel="Copy Pricing Tip"
                  vaultCategory="Pricing & Profit"
                  vaultTitle={`Charm Pricing: ${serviceName.trim() || 'Offer'}`}
                  vaultSubtitle={bizDisplay}
                  onSaveToVault={onSaveToVault}
                />
              </div>
            </article>

            <article className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  4. Word-for-Word Price Explanation Script
                </div>
                <blockquote className="text-sm text-slate-800 dark:text-slate-100 italic leading-relaxed p-4 rounded-xl bg-slate-50 dark:bg-[#040b18]/65 border border-slate-200 dark:border-slate-800">
                  “{result.priceExplanationScript}”
                </blockquote>
              </div>
              <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <CopySaveActions
                  copyText={result.priceExplanationScript}
                  copyLabel="Copy Script"
                  vaultCategory="Pricing & Profit"
                  vaultTitle={`Price Script: ${serviceName.trim() || 'Offer'}`}
                  vaultSubtitle={bizDisplay}
                  onSaveToVault={onSaveToVault}
                />
              </div>
            </article>
          </div>

          {/* 3. High-Margin Add-On / Upsell Ideas */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              3. High-Margin Add-On &amp; Upsell Ideas
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {result.upsellIdeas.map((upsell, idx) => (
                <article
                  key={idx}
                  className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        Upsell 0{idx + 1}
                      </span>
                      <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-50 tabular-nums">
                        +{upsell.suggestedPrice}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {upsell.name}
                    </h4>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      “{upsell.pitchLine}”
                    </p>
                  </div>
                  <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                    <CopySaveActions
                      copyText={`${upsell.name} (+${upsell.suggestedPrice}): "${upsell.pitchLine}"`}
                      copyLabel="Copy Upsell"
                      vaultCategory="Pricing & Profit"
                      vaultTitle={`Upsell: ${upsell.name}`}
                      vaultSubtitle={`${upsell.suggestedPrice} · ${bizDisplay}`}
                      onSaveToVault={onSaveToVault}
                    />
                  </div>
                </article>
              ))}
            </div>
          </section>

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
