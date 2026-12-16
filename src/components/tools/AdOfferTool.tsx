import { useState } from 'react';
import { Loader2, Megaphone } from 'lucide-react';
import type { AdOfferResult, BusinessProfile, VaultCategory } from '../../types';
import { generateToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';

interface AdOfferToolProps {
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

const FOCUS_TYPES = [
  'Full Campaign Pack',
  'Facebook & Instagram Ads',
  'Website Hero Headlines',
  'Local Flyers & Seasonal Promos',
];

export function AdOfferTool({
  profile,
  onBeforeGenerate,
  onGenerationSuccess,
  onSaveToVault,
}: AdOfferToolProps) {
  const [focusType, setFocusType] = useState(FOCUS_TYPES[0]);
  const [offerGoal, setOfferGoal] = useState('');
  const [loading, setLoading] = useState(false);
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

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-xl p-6">
        <div className="pb-5 border-b border-slate-800/80">
          <h2 className="text-xl font-bold text-slate-50">
            Ad, Flyer & Website Copywriter
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            High-converting promos, website headlines, and local ad copy tailored to{' '}
            <span className="font-medium text-emerald-300">{profile.businessName}</span>
            <span className="mx-1.5 text-slate-500" aria-hidden="true">·</span>
            <span>{profile.location}</span>
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-200 mb-1.5">
              Campaign Focus
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#040b18]/80 border border-slate-800 rounded-lg w-fit">
              {FOCUS_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFocusType(type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    focusType === type
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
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
              className="block text-xs font-semibold text-slate-200 mb-1.5"
            >
              Featured Product, Service, or Seasonal Promo (Optional)
            </label>
            <input
              id="offer-goal"
              type="text"
              value={offerGoal}
              onChange={(e) => setOfferGoal(e.target.value)}
              placeholder="e.g., First-Time Customer Bundle — 20% off your first order or free bonus upgrade this month"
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
                  Writing Campaign Copy...
                </>
              ) : (
                <>
                  <Megaphone className="w-4 h-4" />
                  Generate Ad & Offer Pack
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="glass-card rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-28 bg-slate-700 rounded" />
              <div className="h-28 w-full bg-slate-800/80 rounded" />
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <div className="space-y-8">
          <div className="glass-card rounded-xl px-5 py-3.5 text-sm text-slate-200">
            <span className="font-semibold text-emerald-400">Positioning Angle: </span>
            {result.angleSummary}
          </div>

          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-50">
              Facebook & Instagram Ad Variations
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
                      <div className="text-xs font-semibold text-emerald-400">{ad.angle}</div>
                      <h4 className="text-base font-semibold text-slate-50">{ad.headline}</h4>
                      <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-800/80">
                        {ad.primaryText}
                      </p>
                      <div className="text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                        <span className="font-semibold text-slate-300">CTA Button: </span>
                        {ad.callToAction}
                      </div>
                    </div>

                    <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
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
            <h3 className="text-base font-bold text-slate-50">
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
                      <div className="text-xs text-emerald-400 font-mono tabular-nums">
                        Option 0{idx + 1}
                      </div>
                      <h4 className="text-base font-bold text-slate-50">{item.headline}</h4>
                      <p className="text-sm text-slate-200 leading-relaxed">{item.subheadline}</p>
                      <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                        {item.proofLine}
                      </p>
                    </div>
                    <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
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
            <h3 className="text-base font-bold text-slate-50">Flyer & Seasonal Promo Offers</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.seasonalOffers.map((offer, idx) => {
                const copyText = `${offer.offerName}\n${offer.hook}\n\nTerms: ${offer.terms}\nUrgency: ${offer.urgencyLine}`;
                return (
                  <article
                    key={idx}
                    className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <h4 className="text-base font-bold text-slate-50">{offer.offerName}</h4>
                      <p className="text-sm text-slate-200 leading-relaxed">{offer.hook}</p>
                      <div className="text-xs text-slate-300 pt-2 border-t border-slate-800/80 space-y-1">
                        <div>
                          <span className="font-semibold text-slate-100">Offer Terms: </span>
                          {offer.terms}
                        </div>
                        <div>
                          <span className="font-semibold text-emerald-400">Urgency Line: </span>
                          {offer.urgencyLine}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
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
        </div>
      )}
    </div>
  );
}
