import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Megaphone,
  QrCode,
  Sparkles,
} from 'lucide-react';
import type {
  BusinessProfile,
  LocalPromoResult,
  RefineMode,
  VaultCategory,
} from '../../types';
import { generateToolOutput, refineToolOutput } from '../../utils/api';
import { copyTextSafely } from '../../utils/clipboard';
import {
  readStorageJson,
  STORAGE_KEYS,
  writeStorageJson,
  type PromoQrDraft,
} from '../../utils/storage';
import { CopySaveActions } from '../CopySaveActions';
import { RefineBar } from '../RefineBar';

interface LocalPromoQrToolProps {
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

const CAMPAIGN_GOALS = [
  'New Customer Special',
  'Slow-Day Flash Deal',
  'Seasonal Promo',
  'Referral Reward',
] as const;

function normalizeTargetUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || /^mailto:|^tel:/i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function buildQrImageUrl(url: string, provider: 'primary' | 'fallback'): string {
  if (!url) return '';
  if (provider === 'fallback') {
    return `https://quickchart.io/qr?size=520&margin=2&text=${encodeURIComponent(url)}`;
  }
  return `https://api.qrserver.com/v1/create-qr-code/?size=520x520&margin=16&format=png&data=${encodeURIComponent(
    url
  )}`;
}

function normalizePromoResult(raw: unknown): LocalPromoResult {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Unexpected response format from Gemini. Please try again.');
  }
  const obj = raw as Record<string, unknown>;
  const socialObj =
    obj.socialAd && typeof obj.socialAd === 'object'
      ? (obj.socialAd as Record<string, unknown>)
      : {};
  const vipObj =
    obj.vipBlast && typeof obj.vipBlast === 'object'
      ? (obj.vipBlast as Record<string, unknown>)
      : {};

  const headline = String(socialObj.headline ?? obj.headline ?? '').trim();
  const body = String(socialObj.body ?? obj.body ?? '').trim();
  const cta = String(socialObj.cta ?? obj.cta ?? 'Claim Your Offer Today').trim();
  const subject = String(vipObj.subject ?? obj.subject ?? 'Your Local VIP Offer').trim();
  const message = String(vipObj.message ?? obj.message ?? '').trim();
  const windowSignHook = String(obj.windowSignHook ?? obj.counterHook ?? '').trim();

  if (!headline || !body || !message || !windowSignHook) {
    throw new Error('Gemini returned an incomplete promo campaign. Please click Build Promo Campaign again.');
  }

  return {
    socialAd: { headline, body, cta },
    vipBlast: { subject, message },
    windowSignHook,
  };
}

export function LocalPromoQrTool({
  profile,
  isPro,
  draftRevision = 0,
  onBeforeGenerate,
  onGenerationSuccess,
  onRequireUpgrade,
  onSaveToVault,
}: LocalPromoQrToolProps) {
  const hasMountedRef = useRef(false);
  const qrImgRef = useRef<HTMLImageElement | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const initialDraft = readStorageJson<PromoQrDraft | null>(STORAGE_KEYS.draftPromoQr, null);

  const [campaignGoal, setCampaignGoal] = useState<string>(
    initialDraft?.campaignGoal || CAMPAIGN_GOALS[0]
  );
  const [offerDetail, setOfferDetail] = useState(initialDraft?.offerDetail ?? '');
  const [bookingUrl, setBookingUrl] = useState(initialDraft?.bookingUrl ?? '');
  const [debouncedUrl, setDebouncedUrl] = useState(() =>
    normalizeTargetUrl(initialDraft?.bookingUrl ?? '')
  );

  const [loading, setLoading] = useState(false);
  const [refiningMode, setRefiningMode] = useState<RefineMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LocalPromoResult | null>(null);

  const [qrProvider, setQrProvider] = useState<'primary' | 'fallback'>('primary');
  const [qrLoading, setQrLoading] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Restore draft when backup file is imported
  useEffect(() => {
    if (draftRevision === 0) return;
    const restored = readStorageJson<PromoQrDraft | null>(STORAGE_KEYS.draftPromoQr, null);
    if (restored) {
      setCampaignGoal(restored.campaignGoal || CAMPAIGN_GOALS[0]);
      setOfferDetail(restored.offerDetail ?? '');
      setBookingUrl(restored.bookingUrl ?? '');
    }
  }, [draftRevision]);

  // Auto-save campaign goal, offer detail, and booking URL
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    writeStorageJson(
      STORAGE_KEYS.draftPromoQr,
      { campaignGoal, offerDetail, bookingUrl } satisfies PromoQrDraft,
      true
    );
  }, [campaignGoal, offerDetail, bookingUrl]);

  // Debounce live QR generation automatically as user types any URL — even before clicking Generate
  useEffect(() => {
    const normalized = normalizeTargetUrl(bookingUrl);
    if (!normalized) {
      setDebouncedUrl('');
      setQrLoading(false);
      setQrError(null);
      setQrProvider('primary');
      return;
    }

    if (normalized === debouncedUrl) {
      if (qrImgRef.current?.complete && qrImgRef.current.naturalWidth > 0) {
        setQrLoading(false);
      }
      return;
    }

    setQrProvider('primary');
    setQrLoading(true);
    setQrError(null);
    const timer = window.setTimeout(() => {
      setDebouncedUrl(normalized);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [bookingUrl, debouncedUrl]);

  const qrImageUrl = buildQrImageUrl(debouncedUrl, qrProvider);

  useEffect(() => {
    if (qrImageUrl && qrImgRef.current?.complete && qrImgRef.current.naturalWidth > 0) {
      setQrLoading(false);
    }
  }, [qrImageUrl]);

  const runBuildPromoCampaign = async () => {
    if (loading) return;
    setError(null);

    if (!onBeforeGenerate()) {
      setError(
        'Free monthly AI credits reached. Upgrade to BizPilot Plus or enter your access code in the modal to continue.'
      );
      return;
    }

    const businessLabel = String(profile?.businessName ?? '').trim() || 'our local business';
    const effectiveProfile: BusinessProfile = {
      businessName: businessLabel,
      industry: String(profile?.industry ?? '').trim() || 'Local Business',
      location: String(profile?.location ?? '').trim() || 'Local Service Area',
      servicesAndPricing:
        String(profile?.servicesAndPricing ?? '').trim() || 'Core local services',
      brandTone: profile?.brandTone || 'Friendly',
    };
    const selectedGoal = String(campaignGoal || CAMPAIGN_GOALS[0]).trim() || CAMPAIGN_GOALS[0];
    const effectiveOfferDetail =
      String(offerDetail ?? '').trim() ||
      `a special limited-time welcome offer for new local customers at ${businessLabel}`;

    setLoading(true);
    try {
      const raw = await generateToolOutput<LocalPromoResult>('ads', effectiveProfile, {
        campaignGoal: selectedGoal,
        offerDetail: effectiveOfferDetail,
      });
      const normalized = normalizePromoResult(raw);
      setResult(normalized);
      onGenerationSuccess();
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : String(err || 'Unable to generate your promo campaign right now. Please try again.');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runBuildPromoCampaign();
  };

  const handleRefine = async (refineMode: RefineMode) => {
    if (!result) return;
    setRefiningMode(refineMode);
    setError(null);
    try {
      const effectiveProfile: BusinessProfile = {
        businessName: String(profile?.businessName ?? '').trim() || 'our local business',
        industry: String(profile?.industry ?? '').trim() || 'Local Business',
        location: String(profile?.location ?? '').trim() || 'Local Service Area',
        servicesAndPricing:
          String(profile?.servicesAndPricing ?? '').trim() || 'Core local services',
        brandTone: profile?.brandTone || 'Friendly',
      };
      const updated = await refineToolOutput<LocalPromoResult>(
        'ads',
        effectiveProfile,
        result,
        refineMode
      );
      setResult(normalizePromoResult(updated));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : String(err || 'Refinement failed.'));
    } finally {
      setRefiningMode(null);
    }
  };

  const handleDownloadQrPng = async () => {
    if (!qrImageUrl) return;
    setDownloadingQr(true);
    setQrError(null);
    try {
      const response = await fetch(qrImageUrl);
      if (!response.ok) {
        throw new Error('Could not fetch QR image.');
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const safeSlug = (profile.businessName.trim() || 'bizpilot-promo')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${safeSlug || 'bizpilot'}-qr-code.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      setQrError('Unable to download QR PNG right now. Check your connection and try again.');
    } finally {
      setDownloadingQr(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!debouncedUrl) return;
    const ok = await copyTextSafely(debouncedUrl);
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1600);
    } else {
      setQrError('Could not copy automatically. Tap the URL field to copy.');
    }
  };

  const bizDisplay = String(profile?.businessName ?? '').trim() || 'our local business';
  const safeLocation = String(profile?.location ?? '').trim();
  const safeTone = profile?.brandTone || 'Friendly';
  const firstOfferHint = String(profile?.servicesAndPricing ?? '')
    .split(',')[0]
    ?.replace(/\([^)]*\)/g, '')
    .trim();

  return (
    <div className="space-y-6 animate-enter">
      {/* Main 2-Column Workspace: Left = Promo Campaign AI Form, Right = Live QR Code Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Campaign Copy Form */}
        <div className="xl:col-span-7 glass-card rounded-xl p-4 sm:p-6">
          <div className="pb-5 border-b border-slate-200 dark:border-slate-800/80">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Local Promo &amp; QR Code Campaign Builder
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Build a social ad, VIP blast, counter sign hook &amp; scannable QR code strictly for{' '}
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                {bizDisplay}
              </span>
              {safeLocation && (
                <>
                  <span className="mx-1.5 text-slate-400 dark:text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span>{safeLocation}</span>
                </>
              )}
              <span className="mx-1.5 text-slate-400 dark:text-slate-500" aria-hidden="true">
                ·
              </span>
              <span>{safeTone} voice</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
            <div>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                1. Pick Your Campaign Goal
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CAMPAIGN_GOALS.map((goal) => {
                  const active = campaignGoal === goal;
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => setCampaignGoal(goal)}
                      className={`min-h-[44px] px-3.5 py-2.5 text-xs font-semibold rounded-lg border text-left transition-all duration-200 ease-out cursor-pointer ${
                        active
                          ? 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-xs'
                          : 'bg-slate-100/90 dark:bg-[#040b18]/80 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-emerald-500/50'
                      }`}
                    >
                      {goal}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="promo-offer-detail"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                2. Offer Detail (Optional)
              </label>
              <textarea
                id="promo-offer-detail"
                rows={3}
                value={offerDetail}
                onChange={(e) => setOfferDetail(e.target.value)}
                placeholder={
                  firstOfferHint
                    ? `e.g., 20% off ${firstOfferHint} this week (or leave blank for an instant welcome offer)`
                    : 'e.g., 20% off first visit, Free inspection this week (or leave blank to auto-generate a welcome offer)'
                }
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y transition-all duration-200 ease-out"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                Automatically pulls {bizDisplay}&apos;s saved industry, services, and city—or leaves blank to run immediately with a default new-customer welcome offer.
              </p>
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                disabled={loading}
                onClick={() => void runBuildPromoCampaign()}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Generating Campaign...
                  </>
                ) : (
                  <>
                    <Megaphone className="w-4 h-4" />
                    Build Promo Campaign
                  </>
                )}
              </button>
            </div>

            {/* Visible Red Error Alert Right Below the Button */}
            {error && (
              <div
                role="alert"
                className="bg-red-50 dark:bg-red-950/70 border border-red-300 dark:border-red-500/60 text-red-700 dark:text-red-200 rounded-xl px-4 py-3 text-sm font-medium animate-enter"
              >
                {error}
              </div>
            )}
          </form>
        </div>

        {/* Right: Built-In Live QR Code Generator */}
        <div className="xl:col-span-5 glass-card rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Live QR Code Generator
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ready for flyers, counter signs &amp; receipts
                </p>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="promo-booking-url"
              className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
            >
              Booking / Website URL
            </label>
            <input
              id="promo-booking-url"
              type="text"
              value={bookingUrl}
              onChange={(e) => setBookingUrl(e.target.value)}
              placeholder="https://yourwebsite.com/book"
              className="w-full px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
            />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#040b18]/75 p-5 flex flex-col items-center justify-center gap-3 min-h-[240px]">
            {qrImageUrl ? (
              <>
                <div className="relative bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
                  {qrLoading && (
                    <div className="absolute inset-0 bg-white/80 rounded-xl flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                    </div>
                  )}
                  <img
                    ref={qrImgRef}
                    src={qrImageUrl}
                    alt={`Scannable QR code for ${debouncedUrl}`}
                    onLoad={() => {
                      setQrLoading(false);
                      setQrError(null);
                    }}
                    onError={() => {
                      if (qrProvider === 'primary') {
                        setQrProvider('fallback');
                      } else {
                        setQrLoading(false);
                        setQrError('Unable to load QR preview. Check your URL or connection.');
                      }
                    }}
                    className="w-44 h-44 object-contain"
                  />
                </div>
                <div className="flex items-center gap-1.5 max-w-full text-xs text-slate-600 dark:text-slate-300">
                  <ExternalLink className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="truncate max-w-[240px] font-mono">{debouncedUrl}</span>
                </div>
              </>
            ) : (
              <div className="text-center space-y-2 max-w-[250px]">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <QrCode className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Paste your booking page, menu, Google review link, or website above to generate a live scannable QR code.
                </p>
              </div>
            )}
          </div>

          {qrError && (
            <p className="text-xs text-red-600 dark:text-red-300">{qrError}</p>
          )}

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
            <button
              type="button"
              disabled={!qrImageUrl || downloadingQr}
              onClick={handleDownloadQrPng}
              className="w-full sm:flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-45 rounded-lg transition-all duration-200 ease-out whitespace-nowrap cursor-pointer"
            >
              {downloadingQr ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Preparing PNG...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Download QR Code PNG
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!debouncedUrl}
              onClick={handleCopyUrl}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 disabled:opacity-45 rounded-lg transition-all duration-200 ease-out whitespace-nowrap cursor-pointer"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Shimmer Loading State */}
      {loading && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 animate-enter">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="glass-card rounded-xl p-5 space-y-3">
              <div className="h-4 w-32 rounded shimmer-line" />
              <div className="h-6 w-3/4 rounded shimmer-line" />
              <div className="h-28 w-full rounded shimmer-line" />
            </div>
          ))}
        </div>
      )}

      {/* Generated Promo Campaign Deliverables */}
      {!loading && result && (
        <div ref={resultsRef} className="space-y-5 animate-enter">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Deliverable 1: High-Converting Social Ad Copy */}
            <article className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  1. Facebook &amp; Instagram Ad Copy
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 leading-snug">
                  {result.socialAd.headline}
                </h3>
                <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  {result.socialAd.body}
                </p>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Call-to-Action:{' '}
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {result.socialAd.cta}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <CopySaveActions
                  copyText={`${result.socialAd.headline}\n\n${result.socialAd.body}\n\nCTA: ${result.socialAd.cta}${debouncedUrl ? `\nLink: ${debouncedUrl}` : ''}`}
                  copyLabel="Copy Social Ad"
                  vaultCategory="Ads & Offers"
                  vaultTitle={`${campaignGoal} — Social Ad`}
                  vaultSubtitle={profile.businessName.trim() || 'Promo Campaign'}
                  onSaveToVault={onSaveToVault}
                />
              </div>
            </article>

            {/* Deliverable 2: 3-Sentence VIP Text / Email Blast */}
            <article className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  2. 3-Sentence VIP Text / Email Blast
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Subject: {result.vipBlast.subject}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  {result.vipBlast.message}
                </p>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <CopySaveActions
                  copyText={`Subject: ${result.vipBlast.subject}\n\n${result.vipBlast.message}${debouncedUrl ? `\n\n${debouncedUrl}` : ''}`}
                  copyLabel="Copy VIP Blast"
                  vaultCategory="Ads & Offers"
                  vaultTitle={`${campaignGoal} — VIP Blast`}
                  vaultSubtitle={profile.businessName.trim() || 'Promo Campaign'}
                  onSaveToVault={onSaveToVault}
                />
              </div>
            </article>

            {/* Deliverable 3: Short Window Sign / Counter Card Headline */}
            <article className="glass-card rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  3. Window Sign / Counter Card Headline
                </div>
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-3">
                  <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mx-auto" />
                  <p className="text-xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight">
                    {result.windowSignHook}
                  </p>
                  {qrImageUrl && (
                    <div className="inline-flex flex-col items-center gap-1 pt-2">
                      <img
                        src={qrImageUrl}
                        alt="Counter card QR preview"
                        className="w-20 h-20 bg-white p-1.5 rounded-lg border border-slate-200"
                      />
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Scan to Claim · {bizDisplay}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end pt-2 border-t border-slate-200 dark:border-slate-800/80">
                <CopySaveActions
                  copyText={result.windowSignHook}
                  copyLabel="Copy Headline"
                  vaultCategory="Ads & Offers"
                  vaultTitle={`${campaignGoal} — Counter Hook`}
                  vaultSubtitle={profile.businessName.trim() || 'Promo Campaign'}
                  onSaveToVault={onSaveToVault}
                />
              </div>
            </article>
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
