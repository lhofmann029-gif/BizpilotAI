import { useState } from 'react';
import { CalendarDays, Check, Copy, Loader2 } from 'lucide-react';
import type { BusinessProfile, SocialEngineResult, VaultCategory } from '../../types';
import { generateToolOutput } from '../../utils/api';
import { CopySaveActions } from '../CopySaveActions';

interface SocialEngineToolProps {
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

export function SocialEngineTool({
  profile,
  onBeforeGenerate,
  onGenerationSuccess,
  onSaveToVault,
}: SocialEngineToolProps) {
  const [duration, setDuration] = useState<'7' | '30'>('7');
  const [focus, setFocus] = useState('');
  const [formatFilter, setFormatFilter] = useState<string>('All');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SocialEngineResult | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onBeforeGenerate()) return;

    setLoading(true);
    setError(null);
    setFormatFilter('All');
    try {
      const data = await generateToolOutput<SocialEngineResult>('social', profile, {
        duration,
        focus,
      });
      setResult(data);
      onGenerationSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const formats = result
    ? ['All', ...Array.from(new Set(result.posts.map((p) => p.format)))]
    : ['All'];

  const visiblePosts = result
    ? result.posts.filter((p) => formatFilter === 'All' || p.format === formatFilter)
    : [];

  const handleCopyAllHooks = async () => {
    if (!result) return;
    const text = result.posts
      .map((p) => `Day ${p.day} (${p.format}): ${p.reelHook}`)
      .join('\n');
    await navigator.clipboard.writeText(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 1600);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              30-Day Social Media & Content Engine
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Tailored Reels hooks, captions, local hashtags, and neighborhood promo ideas for{' '}
              <span className="font-medium text-slate-800">{profile.businessName}</span>
              <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
              <span>{profile.location}</span>
              <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
              <span>{profile.brandTone} tone</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleGenerate} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Calendar Length
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setDuration('7')}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    duration === '7'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  7-Day Sprint
                </button>
                <button
                  type="button"
                  onClick={() => setDuration('30')}
                  className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    duration === '30'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  30-Day Calendar
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="social-focus"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Monthly Theme or Special Promotion (Optional)
              </label>
              <input
                id="social-focus"
                type="text"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder="e.g. Promote new client package, showcase before/after transformations, fill Tuesday mornings"
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-1">
            <span className="text-xs text-slate-500">
              Pulls directly from your saved services & pricing.
            </span>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Building {duration}-Day Calendar...
                </>
              ) : (
                <>
                  <CalendarDays className="w-4 h-4" />
                  Generate {duration}-Day Content Plan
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-36 bg-slate-200 rounded" />
              <div className="h-5 w-3/4 bg-slate-200 rounded" />
              <div className="h-20 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {!loading && result && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700 max-w-3xl">{result.strategySummary}</p>
            <button
              type="button"
              onClick={handleCopyAllHooks}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedAll ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied All Hooks
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy All {result.posts.length} Hooks
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit overflow-x-auto max-w-full">
            {formats.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  formatFilter === fmt
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visiblePosts.map((post) => {
              const fullCopyText = `${post.reelHook}\n\n${post.caption}\n\n${post.hashtags.join(' ')}\n\nLocal Promo Idea: ${post.localPromoIdea}`;
              return (
                <article
                  key={post.day}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            Day {String(post.day).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-emerald-700">{post.format}</span>
                          <span aria-hidden="true">·</span>
                          <span>{post.theme}</span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 mt-1.5">
                          “{post.reelHook}”
                        </h3>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-100">
                      {post.caption}
                    </p>

                    <div className="text-xs text-slate-500 leading-relaxed">
                      {post.hashtags.join(' ')}
                    </div>

                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Local Promo Idea: </span>
                      {post.localPromoIdea}
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-2 border-t border-slate-100">
                    <CopySaveActions
                      copyText={fullCopyText}
                      copyLabel="Copy Post"
                      vaultCategory="Social Media"
                      vaultTitle={`Day ${post.day}: ${post.theme}`}
                      vaultSubtitle={`${post.format} · ${profile.businessName}`}
                      onSaveToVault={onSaveToVault}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
