import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  Copy,
  Film,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type {
  BusinessProfile,
  RefineMode,
  SocialEngineResult,
  VaultCategory,
  VideoReelsResult,
} from '../../types';
import { SAMPLE_VIDEO_REELS_RESULT } from '../../presets';
import { generateToolOutput, refineToolOutput } from '../../utils/api';
import { copyTextSafely } from '../../utils/clipboard';
import { CopySaveActions } from '../CopySaveActions';
import { RefineBar } from '../RefineBar';

interface SocialEngineToolProps {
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

const MAX_VIDEO_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES: Record<string, string> = {
  'video/mp4': 'video/mp4',
  'video/quicktime': 'video/quicktime',
  'video/webm': 'video/webm',
};

function inferVideoMime(file: File): string | null {
  const normalized = file.type.toLowerCase();
  if (ALLOWED_MIME_TYPES[normalized]) {
    return ALLOWED_MIME_TYPES[normalized];
  }
  const name = file.name.toLowerCase();
  if (name.endsWith('.mp4')) return 'video/mp4';
  if (name.endsWith('.mov')) return 'video/quicktime';
  if (name.endsWith('.webm')) return 'video/webm';
  return null;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Could not read video file data.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Failed to read video file.'));
    reader.readAsDataURL(file);
  });
}

export function SocialEngineTool({
  profile,
  isPro,
  onBeforeGenerate,
  onGenerationSuccess,
  onRequireUpgrade,
  onSaveToVault,
}: SocialEngineToolProps) {
  const [mode, setMode] = useState<'video' | 'calendar'>('video');

  // Video Analyzer State
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoMimeType, setVideoMimeType] = useState<string | null>(null);
  const [videoBase64, setVideoBase64] = useState<string | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoFallbackInfo, setVideoFallbackInfo] = useState<{
    fileName: string;
    sizeMb: string;
  } | null>(null);
  const [videoDescription, setVideoDescription] = useState('');
  const [videoResult, setVideoResult] = useState<VideoReelsResult | null>(
    SAMPLE_VIDEO_REELS_RESULT
  );
  const [isSampleOutput, setIsSampleOutput] = useState(true);
  const [copiedHashtags, setCopiedHashtags] = useState(false);
  const [copiedHookIdx, setCopiedHookIdx] = useState<number | null>(null);

  // Calendar State
  const [duration, setDuration] = useState<'7' | '30'>('7');
  const [focus, setFocus] = useState('');
  const [formatFilter, setFormatFilter] = useState<string>('All');
  const [calendarResult, setCalendarResult] = useState<SocialEngineResult | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  // Shared Status
  const [loading, setLoading] = useState(false);
  const [refiningMode, setRefiningMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

  const handleVideoFileSelect = async (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    setVideoFallbackInfo(null);

    const mime = inferVideoMime(file);
    if (!mime) {
      setError('Unsupported video format. Please upload an .mp4, .mov, or .webm file.');
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
      setVideoFile(null);
      setVideoMimeType(null);
      setVideoBase64(null);
      setVideoPreviewUrl(null);
      setVideoFallbackInfo({ fileName: file.name, sizeMb });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    try {
      const b64 = await readFileAsBase64(file);
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
      const nextUrl = URL.createObjectURL(file);
      setVideoFile(file);
      setVideoMimeType(mime);
      setVideoBase64(b64);
      setVideoPreviewUrl(nextUrl);
      setVideoFallbackInfo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process video file.');
    }
  };

  const handleRemoveVideo = () => {
    if (videoPreviewUrl) {
      URL.revokeObjectURL(videoPreviewUrl);
    }
    setVideoFile(null);
    setVideoMimeType(null);
    setVideoBase64(null);
    setVideoPreviewUrl(null);
    setVideoFallbackInfo(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleGenerateVideoPack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onBeforeGenerate()) return;

    const bizName = String(profile?.businessName || '').trim() || 'Apex Auto Detailing';
    const industry =
      String(profile?.industry || '').trim() || 'Mobile Auto Detailing & Ceramic Coating';
    const location = String(profile?.location || '').trim() || 'Austin, TX';
    const services =
      String(profile?.servicesAndPricing || '').trim() || 'signature services';

    const effectiveDescription =
      videoDescription.trim() ||
      (videoFallbackInfo
        ? `Mobile video clip "${videoFallbackInfo.fileName}" (${videoFallbackInfo.sizeMb} MB) showcasing ${bizName} (${industry}).`
        : `Short-form showcase reel for ${bizName} (${industry}) in ${location}, highlighting ${services} with a scroll-stopping before-and-after transformation and strong local call-to-action.`);

    setLoading(true);
    setError(null);
    try {
      const data = await generateToolOutput<VideoReelsResult>('social_video', profile, {
        videoData: videoBase64,
        videoMimeType,
        description: effectiveDescription,
      });
      setVideoResult(data);
      setIsSampleOutput(false);
      onGenerationSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateCalendar = async (e: React.FormEvent) => {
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
      setCalendarResult(data);
      onGenerationSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefineVideo = async (refineMode: RefineMode) => {
    if (!videoResult) return;
    setRefiningMode(refineMode);
    setError(null);
    try {
      const updated = await refineToolOutput<VideoReelsResult>(
        'social_video',
        profile,
        videoResult,
        refineMode
      );
      setVideoResult(updated);
      setIsSampleOutput(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refinement failed.');
    } finally {
      setRefiningMode(null);
    }
  };

  const handleRefineCalendar = async (refineMode: RefineMode) => {
    if (!calendarResult) return;
    setRefiningMode(refineMode);
    setError(null);
    setFormatFilter('All');
    try {
      const updated = await refineToolOutput<SocialEngineResult>(
        'social',
        profile,
        calendarResult,
        refineMode
      );
      setCalendarResult(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Refinement failed.');
    } finally {
      setRefiningMode(null);
    }
  };

  const formats = calendarResult
    ? ['All', ...Array.from(new Set(calendarResult.posts.map((p) => p.format)))]
    : ['All'];

  const visiblePosts = calendarResult
    ? calendarResult.posts.filter((p) => formatFilter === 'All' || p.format === formatFilter)
    : [];

  const handleCopyAllHooks = async () => {
    if (!calendarResult) return;
    const text = calendarResult.posts
      .map((p) => `Day ${p.day} (${p.format}): ${p.reelHook}`)
      .join('\n');
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1600);
    }
  };

  const handleCopyHashtags = async () => {
    if (!videoResult) return;
    const ok = await copyTextSafely(videoResult.hashtags.join(' '));
    if (ok) {
      setCopiedHashtags(true);
      setTimeout(() => setCopiedHashtags(false), 1600);
    }
  };

  const handleCopyHook = async (hook: string, idx: number) => {
    const ok = await copyTextSafely(hook);
    if (ok) {
      setCopiedHookIdx(idx);
      setTimeout(() => setCopiedHookIdx(null), 1600);
    }
  };

  return (
    <div className="space-y-6 animate-enter">
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800/80">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Video-to-Viral Reels &amp; Social Engine
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Tailored strictly for{' '}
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
              <span className="mx-1.5 text-slate-400 dark:text-slate-500" aria-hidden="true">
                ·
              </span>
              <span>{profile.brandTone} voice</span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setMode('video');
                setError(null);
              }}
              className={`min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'video'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Video Analyzer
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('calendar');
                setError(null);
              }}
              className={`min-h-[44px] sm:min-h-[34px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'calendar'
                  ? 'bg-emerald-500 text-slate-950 font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              7 / 30-Day Calendar
            </button>
          </div>
        </div>

        {mode === 'video' ? (
          <form onSubmit={handleGenerateVideoPack} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              {/* Drag-and-Drop Video Upload Box */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Upload Short Video Clip (.mp4, .mov, .webm)
                </span>

                {!videoFile ? (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      handleVideoFileSelect(e.dataTransfer.files?.[0]);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    className={`border-2 border-dashed rounded-xl p-6 text-center transition-all duration-200 ease-out cursor-pointer ${
                      isDragging
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-[#040b18]/65 hover:border-emerald-500/70'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
                      onChange={(e) => handleVideoFileSelect(e.target.files?.[0])}
                      className="hidden"
                    />
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                      <UploadCloud className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Drag &amp; drop your video here, or tap to browse
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Direct video upload up to 10MB (.mp4, .mov, .webm). Larger clips automatically use fast text-only mode.
                    </p>
                  </div>
                ) : (
                  <div className="border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 bg-slate-50 dark:bg-[#040b18]/80 space-y-3">
                    {videoPreviewUrl && (
                      <video
                        src={videoPreviewUrl}
                        controls
                        playsInline
                        className="w-full max-h-56 rounded-lg bg-black"
                      />
                    )}
                    <div className="flex items-center justify-between gap-3 px-1">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {videoFile.name}
                        </p>
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {(videoFile.size / (1024 * 1024)).toFixed(2)} MB · Ready for AI analysis
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveVideo}
                        className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-500/15 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                )}

                {videoFallbackInfo && (
                  <div
                    role="status"
                    className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1 flex-1 min-w-0">
                      <p className="font-semibold">
                        Switched to fast text-only mode ({videoFallbackInfo.fileName} is {videoFallbackInfo.sizeMb} MB)
                      </p>
                      <p className="leading-relaxed">
                        Mobile videos over 10MB skip heavy uploading so your browser stays fast. Describe your clip on the right or click Generate directly to build your Reels hooks &amp; captions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVideoFallbackInfo(null)}
                      className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload a short clip under 10MB for AI video vision analysis, or describe your video idea on the right.
                </p>
              </div>

              {/* Optional Text Description Box */}
              <div className="space-y-2">
                <label
                  htmlFor="video-description"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Optional Video Idea / Description
                </label>
                <textarea
                  id="video-description"
                  rows={6}
                  value={videoDescription}
                  onChange={(e) => setVideoDescription(e.target.value)}
                  placeholder={
                    profile.businessName.trim()
                      ? `Describe what happens in your clip for ${profile.businessName} (e.g., showcasing ${profile.servicesAndPricing.split(',')[0]?.replace(/\([^)]*\)/g, '').trim() || profile.industry || 'your signature service'}, behind-the-scenes work, or customer results).`
                      : 'Describe what happens in your clip or what you want to promote for your business.'
                  }
                  className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-xl placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y transition-all duration-200 ease-out"
                />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Works alongside your uploaded video or on its own if you prefer describing your idea.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {videoFile ? 'Analyzing Video & Writing Hooks...' : 'Generating Reels Pack...'}
                  </>
                ) : (
                  <>
                    <Film className="w-4 h-4" />
                    {videoFile
                      ? 'Analyze Video & Write Reels Pack'
                      : videoFallbackInfo
                        ? 'Generate Reels Pack (Text Mode)'
                        : videoResult
                          ? 'Generate New'
                          : 'Generate Hooks & Captions'}
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleGenerateCalendar} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Calendar Length
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setDuration('7')}
                    className={`px-3 py-2 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                      duration === '7'
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    7-Day Sprint
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuration('30')}
                    className={`px-3 py-2 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                      duration === '30'
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    30-Day Calendar
                  </button>
                </div>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="social-focus"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Campaign Focus or Special Promotion (Optional)
                </label>
                <input
                  id="social-focus"
                  type="text"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                  placeholder={
                    profile.businessName.trim()
                      ? `Specify a focus for ${profile.businessName} (optional — e.g., highlight ${profile.servicesAndPricing.split(',')[0]?.replace(/\([^)]*\)/g, '').trim() || 'your flagship offer'} or a local seasonal promo)`
                      : 'Specify a campaign focus or promotion (optional)'
                  }
                  className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Pulls directly from your saved Business Setup &amp; offerings.
              </span>
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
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
        )}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-enter">
          {[1, 2, 3, 4].map((idx) => (
            <div key={idx} className="glass-card rounded-xl p-5 space-y-3">
              <div className="h-4 w-36 rounded shimmer-line" />
              <div className="h-5 w-3/4 rounded shimmer-line" />
              <div className="h-20 w-full rounded shimmer-line" />
            </div>
          ))}
        </div>
      )}

      {/* Video Analysis Output */}
      {!loading && mode === 'video' && videoResult && (
        <div className="space-y-6 animate-enter">
          <div className="glass-card rounded-xl px-5 py-4 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                AI Video Breakdown
              </span>
              {isSampleOutput && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                  Sample Output · Tap &ldquo;Generate New&rdquo; to customize
                </span>
              )}
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {videoResult.videoObservations}
            </p>
          </div>

          <section className="glass-card rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                5 Scroll-Stopping On-Screen Text Hooks
              </h3>
              <CopySaveActions
                copyText={videoResult.onScreenHooks.map((h, i) => `${i + 1}. ${h}`).join('\n')}
                copyLabel="Copy All 5 Hooks"
                vaultCategory="Social Media"
                vaultTitle={`5 Video Hooks — ${profile.businessName}`}
                vaultSubtitle="Reels & TikTok Video Analysis"
                onSaveToVault={onSaveToVault}
              />
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800/80 border-t border-slate-200 dark:border-slate-800/80">
              {videoResult.onScreenHooks.map((hook, idx) => (
                <div key={idx} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                      0{idx + 1}
                    </span>
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {hook}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyHook(hook, idx)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedHookIdx === idx ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              3 Ready-to-Post Instagram &amp; TikTok Captions
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {videoResult.captions.map((item, idx) => {
                const fullCaption = `${item.caption}\n\n${videoResult.suggestedCta}\n\n${videoResult.hashtags.join(' ')}`;
                return (
                  <article
                    key={idx}
                    className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.style}
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800/80">
                        {item.caption}
                      </p>
                    </div>
                    <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      <CopySaveActions
                        copyText={fullCaption}
                        copyLabel="Copy Caption"
                        vaultCategory="Social Media"
                        vaultTitle={`Reel Caption (${item.style})`}
                        vaultSubtitle={profile.businessName}
                        onSaveToVault={onSaveToVault}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Targeted Hashtags{profile.location.trim() ? ` (${profile.location})` : ''}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {videoResult.hashtags.join(' ')}
                </p>
              </div>
              <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={handleCopyHashtags}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedHashtags ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Copied Hashtags
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Hashtags
                    </>
                  )}
                </button>
              </div>
            </section>

            <section className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Suggested Call-to-Action
                </h3>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed">
                  {videoResult.suggestedCta}
                </p>
              </div>
              <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <CopySaveActions
                  copyText={videoResult.suggestedCta}
                  copyLabel="Copy CTA"
                  vaultCategory="Social Media"
                  vaultTitle={`Reels CTA — ${profile.businessName}`}
                  vaultSubtitle={profile.location}
                  onSaveToVault={onSaveToVault}
                />
              </div>
            </section>
          </div>

          <RefineBar
            isPro={isPro}
            refiningMode={refiningMode}
            onRefine={handleRefineVideo}
            onRequireUpgrade={() => onRequireUpgrade('1-Click Regenerate & Refine')}
          />
        </div>
      )}

      {/* Calendar Output */}
      {!loading && mode === 'calendar' && calendarResult && (
        <div className="space-y-4 animate-enter">
          <div className="glass-card rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700 dark:text-slate-200 max-w-3xl">
              {calendarResult.strategySummary}
            </p>
            <button
              type="button"
              onClick={handleCopyAllHooks}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedAll ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Copied All Hooks
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy All {calendarResult.posts.length} Hooks
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg w-fit overflow-x-auto max-w-full">
            {formats.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                  formatFilter === fmt
                    ? 'bg-emerald-500 text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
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
                  className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                            Day {String(post.day).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-emerald-700 dark:text-emerald-400">
                            {post.format}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{post.theme}</span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 mt-1.5">
                          “{post.reelHook}”
                        </h3>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800/80">
                      {post.caption}
                    </p>

                    <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {post.hashtags.join(' ')}
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Promo Idea:{' '}
                      </span>
                      {post.localPromoIdea}
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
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

          <RefineBar
            isPro={isPro}
            refiningMode={refiningMode}
            onRefine={handleRefineCalendar}
            onRequireUpgrade={() => onRequireUpgrade('1-Click Regenerate & Refine')}
          />
        </div>
      )}
    </div>
  );
}
