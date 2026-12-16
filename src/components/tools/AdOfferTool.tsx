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
  }) => void;
}

const FOCUS_TYPES = [
  'Full Campaign Pack',
  'Facebook & Instagram Ads',
  'Landing Page Headlines',
  'Seasonal Promo Offers',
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
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-5 border-b border-slate-100">
          <h2 className="text-xl font-bold text-slate-900">
            Website, Ad & Offer Copywriter
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            High-converting Meta ads, landing page headlines, and seasonal promos tailored to{' '}
            <span className="font-medium text-slate-800">{profile.businessName}</span>
            <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
            <span>{profile.location}</span>
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Campaign Focus
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {FOCUS_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setFocusType(type)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    focusType === type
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
              htmlFor="offer-goal"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Featured Service, Promo Price, or Season (Optional)
            </label>
            <input
              id="offer-goal"
              type="text"
              value={offerGoal}
              onChange={(e) => setOfferGoal(e.target.value)}
              placeholder="e.g. New Client Intro Package — $50 off first visit this month, limited to 20 spots"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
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
          className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-5 py-4 text-sm"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-28 bg-slate-200 rounded" />
              <div className="h-28 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <div className="space-y-8">
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 text-sm text-slate-700">
            <span className="font-semibold text-slate-900">Positioning Angle: </span>
            {result.angleSummary}
          </div>

          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Facebook & Instagram Ad Variations
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {result.metaAds.map((ad, idx) => {
                const copyText = `Headline: ${ad.headline}\n\n${ad.primaryText}\n\nCTA Button: ${ad.callToAction}`;
                return (
                  <article
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-emerald-700">{ad.angle}</div>
                      <h4 className="text-base font-semibold text-slate-900">{ad.headline}</h4>
                      <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-100">
                        {ad.primaryText}
                      </p>
                      <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                        <span className="font-semibold text-slate-700">CTA Button: </span>
                        {ad.callToAction}
                      </div>
                    </div>

                    <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                      <CopySaveActions
                        copyText={copyText}
                        copyLabel="Copy Ad"
                        vaultCategory="Ads & Offers"
                        vaultTitle={`Meta Ad: ${ad.headline}`}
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
            <h3 className="text-base font-bold text-slate-900">
              Website Landing Page Headlines
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {result.landingHeadlines.map((item, idx) => {
                const copyText = `${item.headline}\n\n${item.subheadline}\n\nProof: ${item.proofLine}`;
                return (
                  <article
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        Option 0{idx + 1}
                      </div>
                      <h4 className="text-base font-bold text-slate-900">{item.headline}</h4>
                      <p className="text-sm text-slate-700 leading-relaxed">{item.subheadline}</p>
                      <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                        {item.proofLine}
                      </p>
                    </div>
                    <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                      <CopySaveActions
                        copyText={copyText}
                        copyLabel="Copy Hero"
                        vaultCategory="Ads & Offers"
                        vaultTitle={`Landing Headline: ${item.headline}`}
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
            <h3 className="text-base font-bold text-slate-900">Seasonal Promo Offers</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.seasonalOffers.map((offer, idx) => {
                const copyText = `${offer.offerName}\n${offer.hook}\n\nTerms: ${offer.terms}\nUrgency: ${offer.urgencyLine}`;
                return (
                  <article
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <h4 className="text-base font-bold text-slate-900">{offer.offerName}</h4>
                      <p className="text-sm text-slate-700 leading-relaxed">{offer.hook}</p>
                      <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 space-y-1">
                        <div>
                          <span className="font-semibold text-slate-800">Offer Terms: </span>
                          {offer.terms}
                        </div>
                        <div>
                          <span className="font-semibold text-emerald-700">Urgency Line: </span>
                          {offer.urgencyLine}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-end pt-2 border-t border-slate-100">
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
