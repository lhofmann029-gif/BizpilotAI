import { useState } from 'react';
import { Loader2, MessageSquareQuote, Star } from 'lucide-react';
import type {
  BusinessProfile,
  RefineMode,
  ReviewResponderResult,
  VaultCategory,
} from '../../types';
import { generateToolOutput, refineToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';
import { RefineBar } from '../RefineBar';

interface ReviewResponderToolProps {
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

function buildDynamicSamples(profile: BusinessProfile) {
  const biz = profile.businessName.trim() || 'our business';
  const leadOffer =
    profile.servicesAndPricing
      .split(',')[0]
      ?.replace(/\([^)]*\)/g, '')
      .trim() ||
    profile.industry.trim() ||
    'service';
  const city = profile.location.trim() || 'the area';

  return [
    {
      label: '5★ Sample',
      rating: 5,
      name: 'Alex M.',
      text: `Worked with ${biz} for ${leadOffer} in ${city} and had an incredible experience from start to finish. Communication was clear, pricing was transparent, and the results exceeded expectations.`,
    },
    {
      label: '2★ Sample',
      rating: 2,
      name: 'Jordan K.',
      text: `The ${leadOffer} at ${biz} turned out fine, but scheduling ran behind our expected window without an update and the final invoice was slightly higher than the initial estimate.`,
    },
  ];
}

export function ReviewResponderTool({
  profile,
  isPro,
  onBeforeGenerate,
  onGenerationSuccess,
  onRequireUpgrade,
  onSaveToVault,
}: ReviewResponderToolProps) {
  const [rating, setRating] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [loading, setLoading] = useState(false);
  const [refiningMode, setRefiningMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReviewResponderResult | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) {
      setError('Paste a customer review first so BizPilot AI can write tailored replies.');
      return;
    }
    if (!onBeforeGenerate()) return;

    setLoading(true);
    setError(null);
    try {
      const data = await generateToolOutput<ReviewResponderResult>('review', profile, {
        rating,
        reviewerName,
        reviewText,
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
      const updated = await refineToolOutput<ReviewResponderResult>(
        'review',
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

  const sampleReviews = buildDynamicSamples(profile);

  return (
    <div className="space-y-6 animate-enter">
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800/80">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Customer Review Responder
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Paste any positive or negative review to get 3 tailored, human-sounding replies strictly for{' '}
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

          <div className="flex flex-wrap items-center gap-1.5">
            {sampleReviews.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setRating(sample.rating);
                  setReviewerName(sample.name);
                  setReviewText(sample.text);
                  setError(null);
                }}
                className="min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-800 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Star Rating
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg w-fit max-w-full overflow-x-auto">
                {[5, 4, 3, 2, 1].map((stars) => (
                  <button
                    key={stars}
                    type="button"
                    onClick={() => setRating(stars)}
                    className={`inline-flex items-center justify-center gap-1 min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      rating === stars
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <span>{stars}</span>
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="reviewer-name"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Customer Name (Optional)
              </label>
              <input
                id="reviewer-name"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Customer first name or initials"
                className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="review-text"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Customer Review
            </label>
            <textarea
              id="review-text"
              rows={4}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder={
                profile.businessName.trim()
                  ? `Paste a Google, Yelp, or Facebook review left for ${profile.businessName}...`
                  : 'Paste any customer review left for your business...'
              }
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y transition-all duration-200 ease-out"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Writing 3 Review Replies...
                </>
              ) : (
                <>
                  <MessageSquareQuote className="w-4 h-4" />
                  Write 3 Review Replies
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-enter">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="glass-card rounded-xl p-5 space-y-3">
              <div className="h-4 w-28 rounded shimmer-line" />
              <div className="h-28 w-full rounded shimmer-line" />
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <div className="space-y-4 animate-enter">
          <div className="glass-card rounded-xl px-5 py-3.5 text-sm text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Response Approach:{' '}
            </span>
            {result.sentimentSummary}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {result.responses.map((option) => (
              <article
                key={option.style}
                className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {option.style}
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 mt-0.5">
                      {option.label}
                    </h3>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed pt-3 border-t border-slate-200 dark:border-slate-800/80">
                    {option.body}
                  </p>

                  {option.seoKeywordsUsed?.length > 0 && (
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Search keywords:{' '}
                      </span>
                      {option.seoKeywordsUsed.join(' · ')}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  <CopySaveActions
                    copyText={option.body}
                    copyLabel="Copy Reply"
                    vaultCategory="Review Replies"
                    vaultTitle={`${option.style} Reply (${rating}★)`}
                    vaultSubtitle={profile.businessName}
                    onSaveToVault={onSaveToVault}
                  />
                </div>
              </article>
            ))}
          </div>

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
