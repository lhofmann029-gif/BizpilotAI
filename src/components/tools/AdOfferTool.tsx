import { useState } from 'react';
import { Loader2, Megaphone } from 'lucide-react';
import type {
  AdOfferResult,
  BusinessProfile,
  RefineMode,
  VaultCategory,
} from '../../types';
import { generateToolOutput, refineToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';
import { RefineBar } from '../RefineBar';

interface AdOfferToolProps {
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

const FOCUS_TYPES = [
  'Full Campaign Pack',
  'Facebook & Instagram Ads',
  'Website Hero Headlines',
  'Local Flyers & Seasonal Promos',
];

export function AdOfferTool({
  profile,
  isPro,
  onBeforeGenerate,
  onGenerationSuccess,
  onRequireUpgrade,
  onSaveToVault,
}: AdOfferToolProps) {
  const [focusType, setFocusType] = useState(FOCUS_TYPES[0]);
  const [offerGoal, setOfferGoal] = useState('');
  const [loading, setLoading] = useState(false);
  const [refiningMode, setRefiningMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AdOfferResult | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onBeforeGenerate()) return;

    setLoading(true);
    setError(null);
    try {
      const data = await generateToolOutput<AdOfferResult>('ads', profile, {
        focusType,
        offerGoal,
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
      const updated = await refineToolOutput<AdOfferResult>(
        'ads',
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
      <div className="glass-card rounded-xl p-6">
        <div className="pb-5 border-b border-slate-200 dark:border-slate-800/80">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Ad, Flyer &amp; Website Copywriter
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            High-converting promos, website headlines, and local ad copy strictly for{' '}
            <span className="font-medium text-emerald-700 dark:text-emerald-300">
              {profile.businessName.trim() || 'your business'}
            </span>
            {profile.location.trim() && (
              <>
                <span className="mx-1.5 text-slate-400 dark:text-slate-500" aria-hidden="true">
                  ·
                </span>
                <span>{profile.location}</span>
              </>
            )}
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
              Campaign Focus
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
              {FOCUS_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFocusType(type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                    focusType === type
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="offer-goal"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Featured Product, Service, or Seasonal Promo (Optional)
            </label>
            <input
              id="offer-goal"
              type="text"
              value={offerGoal}
              onChange={(e) => setOfferGoal(e.target.value)}
              placeholder={
                profile.servicesAndPricing.trim()
                  ? `Which ${profile.businessName.trim() || 'business'} offer should we spotlight? (e.g., ${profile.servicesAndPricing.split(',')[0]?.trim()})`
                  : 'Specify the product, service, or seasonal promotion to feature (optional)'
              }
              className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Writing Campaign Copy...
                </>
              ) : (
                <>
                  <Megaphone className="w-4 h-4" />
                  Generate Ad &amp; Offer Pack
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-enter">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="glass-card rounded-xl p-5 space-y-3">
              <div className="h-4 w-28 rounded shimmer-line" />
              <div className="h-28 w-full rounded shimmer-line" />
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <div className="space-y-8 animate-enter">
          <div className="glass-card rounded-xl px-5 py-3.5 text-sm text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Positioning Angle:{' '}
            </span>
            {result.angleSummary}
          </div>

          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Facebook &amp; Instagram Ad Variations
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {result.metaAds.map((ad, idx) => {
                const copyText = `Headline: ${ad.headline}\n\n${ad.primaryText}\n\nCTA Button: ${ad.callToAction}`;
                return (
                  <article
                    key={idx}
                    className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {ad.angle}
                      </div>
                      <h4 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                        {ad.headline}
                      </h4>
                      <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800/80">
                        {ad.primaryText}
                      </p>
                      <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          CTA Button:{' '}
                        </span>
                        {ad.callToAction}
                      </div>
                    </div>

                    <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      <CopySaveActions
                        copyText={copyText}
                        copyLabel="Copy Ad"
                        vaultCategory="Ads & Offers"
                        vaultTitle={`Ad: ${ad.headline}`}
                        vaultSubtitle={`${ad.angle} · ${profile.businessName}`}
                        onSaveToVault={onSaveToVault}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Website Hero Headlines
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {result.landingHeadlines.map((item, idx) => {
                const copyText = `${item.headline}\n\n${item.subheadline}\n\nProof: ${item.proofLine}`;
                return (
                  <article
                    key={idx}
                    className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        Option 0{idx + 1}
                      </div>
                      <h4 className="text-base font-bold text-slate-900 dark:text-slate-50">
                        {item.headline}
                      </h4>
                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {item.subheadline}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                        {item.proofLine}
                      </p>
                    </div>
                    <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      <CopySaveActions
                        copyText={copyText}
                        copyLabel="Copy Hero"
                        vaultCategory="Ads & Offers"
                        vaultTitle={`Website Headline: ${item.headline}`}
                        vaultSubtitle={profile.businessName}
                        onSaveToVault={onSaveToVault}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Flyer &amp; Seasonal Promo Offers
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.seasonalOffers.map((offer, idx) => {
                const copyText = `${offer.offerName}\n${offer.hook}\n\nTerms: ${offer.terms}\nUrgency: ${offer.urgencyLine}`;
                return (
                  <article
                    key={idx}
                    className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <h4 className="text-base font-bold text-slate-900 dark:text-slate-50">
                        {offer.offerName}
                      </h4>
                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        {offer.hook}
                      </p>
                      <div className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            Offer Terms:{' '}
                          </span>
                          {offer.terms}
                        </div>
                        <div>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            Urgency Line:{' '}
                          </span>
                          {offer.urgencyLine}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      <CopySaveActions
                        copyText={copyText}
                        copyLabel="Copy Offer"
                        vaultCategory="Ads & Offers"
                        vaultTitle={offer.offerName}
                        vaultSubtitle={profile.businessName}
                        onSaveToVault={onSaveToVault}
                      />
                    </div>
                  </article>
                );
              })}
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
