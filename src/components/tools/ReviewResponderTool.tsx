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
  }) => void;
}

const SAMPLE_REVIEWS = [
  {
    label: '5★ Rave Review',
    rating: 5,
    name: 'Hannah M.',
    text: 'I booked my first appointment here last week and had an amazing experience from start to finish. The front desk was welcoming, everything ran right on time, and the results exceeded what I expected. Already booked my next visit!',
  },
  {
    label: '2★ Wait-Time Complaint',
    rating: 2,
    name: 'David R.',
    text: 'The actual service was fine, but I waited 25 minutes past my scheduled appointment time with no heads up at check-in. Pricing was also slightly higher than what I expected from the phone quote.',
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
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              5-Star Google Review Responder
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Paste any positive or negative review to generate Short, Warm, and SEO-Boosted replies for{' '}
              <span className="font-medium text-slate-800">{profile.businessName}</span>
              <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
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
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try {sample.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Star Rating
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
                {[5, 4, 3, 2, 1].map((stars) => (
                  <button
                    key={stars}
                    type="button"
                    onClick={() => setRating(stars)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                      rating === stars
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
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
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Reviewer Name (Optional)
              </label>
              <input
                id="reviewer-name"
                type="text"
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="e.g. Sarah T."
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="review-text"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Customer Google Review
            </label>
            <textarea
              id="review-text"
              rows={4}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Paste the customer's Google Business Profile review here..."
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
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
                  Writing 3 Review Replies...
                </>
              ) : (
                <>
                  <MessageSquareQuote className="w-4 h-4" />
                  Write 3 Google Review Replies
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 text-sm text-slate-700">
            <span className="font-semibold text-slate-900">Response Approach: </span>
            {result.sentimentSummary}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {result.responses.map((option) => (
              <article
                key={option.style}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-emerald-700">{option.style}</div>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                      {option.label}
                    </h3>
                  </div>

                  <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed pt-3 border-t border-slate-100">
                    {option.body}
                  </p>

                  {option.seoKeywordsUsed?.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">Local SEO terms: </span>
                      {option.seoKeywordsUsed.join(' · ')}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end pt-2 border-t border-slate-100">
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
