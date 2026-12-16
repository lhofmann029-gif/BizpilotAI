import { useState } from 'react';
import { Loader2, MessageSquareQuote, Star } from 'lucide-react';
import type { BusinessProfile, ReviewResponderResult, VaultCategory } from '../../types';
import { generateToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';

interface ReviewResponderToolProps {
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

const SAMPLE_REVIEWS = [
  {
    label: '5★ Rave Review',
    rating: 5,
    name: 'Hannah M.',
    text: 'Ordered from this team for the first time last week and had an awesome experience from start to finish. Communication was super clear, everything was delivered right on schedule, and the quality blew us away. Already recommended them to my neighbors!',
  },
  {
    label: '2★ Wait / Pricing Issue',
    rating: 2,
    name: 'David R.',
    text: 'The final product was solid, but our order ran 25 minutes behind the promised pickup window with no heads up. The final total was also slightly higher than what I expected from the initial quote.',
  },
];

export function ReviewResponderTool({
  profile,
  onBeforeGenerate,
  onGenerationSuccess,
  onSaveToVault,
}: ReviewResponderToolProps) {
  const [rating, setRating] = useState(5);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewText, setReviewText] = useState('');
  const [loading, setLoading] = useState(false);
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

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-800/80">
          <div>
            <h2 className="text-xl font-bold text-slate-50">
              Customer Review Responder
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              Paste any positive or negative review to get 3 tailored, human-sounding replies for{' '}
              <span className="font-medium text-emerald-300">{profile.businessName}</span>
              <span className="mx-1.5 text-slate-500" aria-hidden="true">·</span>
              <span>{profile.location}</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {SAMPLE_REVIEWS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setRating(sample.rating);
                  setReviewerName(sample.name);
                  setReviewText(sample.text);
                  setError(null);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-300 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-200 mb-1.5">
                Star Rating
              </span>
              <div className="flex items-center gap-1 p-1 bg-[#040b18]/80 border border-slate-800 rounded-lg w-fit">
                {[5, 4, 3, 2, 1].map((stars) => (
                  <button
                    key={stars}
                    type="button"
                    onClick={() => setRating(stars)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      rating === stars
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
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
                className="block text-xs font-semibold text-slate-200 mb-1.5"
              >
                Customer Name (Optional)
              </label>
              <input
                id="reviewer-name"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="e.g., Sarah T."
                className="w-full px-3.5 py-2 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="review-text"
              className="block text-xs font-semibold text-slate-200 mb-1.5"
            >
              Customer Review
            </label>
            <textarea
              id="review-text"
              rows={4}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Paste any Google, Yelp, Trustpilot, or Facebook review here..."
              className="w-full px-3.5 py-2.5 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400 resize-y"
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
          className="bg-red-950/60 border border-red-500/40 text-red-200 rounded-xl px-5 py-4 text-sm"
        >
          {error}
        </div>
      )}

      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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
        <div className="space-y-4">
          <div className="glass-card rounded-xl px-5 py-3.5 text-sm text-slate-200">
            <span className="font-semibold text-emerald-400">Response Approach: </span>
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
                    <div className="text-xs font-semibold text-emerald-400">{option.style}</div>
                    <h3 className="text-base font-semibold text-slate-50 mt-0.5">
                      {option.label}
                    </h3>
                  </div>

                  <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed pt-3 border-t border-slate-800/80">
                    {option.body}
                  </p>

                  {option.seoKeywordsUsed?.length > 0 && (
                    <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                      <span className="font-medium text-slate-300">Search keywords: </span>
                      {option.seoKeywordsUsed.join(' · ')}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end pt-2 border-t border-slate-800/80">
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
        </div>
      )}
    </div>
  );
}
