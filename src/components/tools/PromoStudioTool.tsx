import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  Loader2,
  Lock,
  RotateCcw,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import type { BusinessProfile, FlyerCopyResult } from '../../types';
import { generateToolOutput } from '../../utils/api';
import {
  readStorageJson,
  STORAGE_KEYS,
  writeStorageJson,
  type FlyerDraft,
} from '../../utils/storage';

interface PromoStudioToolProps {
  profile: BusinessProfile;
  isPro: boolean;
  draftRevision?: number;
  onRequireUpgrade: (featureLabel?: string) => void;
}

type FormatId = 'post' | 'story' | 'flyer';
type LayoutTemplate = 'split' | 'luxury' | 'poster';

interface BackgroundPreset {
  id: string;
  name: string;
  bg1: string;
  bg2: string;
  accent: string;
  text: string;
  muted: string;
  ctaText: string;
  texture: 'mesh' | 'grid' | 'rays';
  isLight: boolean;
}

const FORMATS: Record<
  FormatId,
  { label: string; width: number; height: number; aspectClass: string }
> = {
  post: {
    label: 'Instagram Square (1080×1080)',
    width: 1080,
    height: 1080,
    aspectClass: 'aspect-square max-w-[480px]',
  },
  story: {
    label: 'Story / Reel Cover (1080×1920)',
    width: 1080,
    height: 1920,
    aspectClass: 'aspect-[9/16] max-w-[330px]',
  },
  flyer: {
    label: 'Printable Flyer (8.5×11)',
    width: 1275,
    height: 1650,
    aspectClass: 'aspect-[1275/1650] max-w-[390px]',
  },
};

const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'emerald-aurora',
    name: 'Emerald Midnight',
    bg1: '#040b18',
    bg2: '#0d2647',
    accent: '#34d399',
    text: '#f8fafc',
    muted: '#cbd5e1',
    ctaText: '#040b18',
    texture: 'mesh',
    isLight: false,
  },
  {
    id: 'nordic-marble',
    name: 'Clean Editorial',
    bg1: '#f8fafc',
    bg2: '#e2e8f0',
    accent: '#059669',
    text: '#0f172a',
    muted: '#475569',
    ctaText: '#ffffff',
    texture: 'grid',
    isLight: true,
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    bg1: '#09090b',
    bg2: '#231b12',
    accent: '#f59e0b',
    text: '#fafaf9',
    muted: '#d6d3d1',
    ctaText: '#09090b',
    texture: 'rays',
    isLight: false,
  },
  {
    id: 'cobalt-studio',
    name: 'Deep Cobalt',
    bg1: '#071330',
    bg2: '#163570',
    accent: '#38bdf8',
    text: '#f8fafc',
    muted: '#cbd5e1',
    ctaText: '#082f49',
    texture: 'rays',
    isLight: false,
  },
  {
    id: 'terracotta-luxe',
    name: 'Warm Terracotta',
    bg1: '#281014',
    bg2: '#522029',
    accent: '#fb7185',
    text: '#fff1f2',
    muted: '#fecdd3',
    ctaText: '#281014',
    texture: 'mesh',
    isLight: false,
  },
];

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawTexturedBackdrop(
  ctx: CanvasRenderingContext2D,
  preset: BackgroundPreset,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, preset.bg1);
  grad.addColorStop(1, preset.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  if (preset.texture === 'mesh') {
    const g1 = ctx.createRadialGradient(x + w * 0.85, y + h * 0.15, 0, x + w * 0.85, y + h * 0.15, w * 0.72);
    g1.addColorStop(0, `${preset.accent}3a`);
    g1.addColorStop(1, `${preset.accent}00`);
    ctx.fillStyle = g1;
    ctx.fillRect(x, y, w, h);

    const g2 = ctx.createRadialGradient(x + w * 0.15, y + h * 0.88, 0, x + w * 0.15, y + h * 0.88, w * 0.6);
    g2.addColorStop(0, `${preset.accent}24`);
    g2.addColorStop(1, `${preset.accent}00`);
    ctx.fillStyle = g2;
    ctx.fillRect(x, y, w, h);
  } else if (preset.texture === 'grid') {
    ctx.fillStyle = preset.isLight ? 'rgba(15, 23, 42, 0.055)' : 'rgba(248, 250, 252, 0.06)';
    const step = 34;
    for (let gx = x + 24; gx < x + w; gx += step) {
      for (let gy = y + 24; gy < y + h; gy += step) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (preset.texture === 'rays') {
    ctx.save();
    ctx.fillStyle = `${preset.accent}12`;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.35, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function deriveProfileBullets(profile: BusinessProfile): string[] {
  const parts = profile.servicesAndPricing
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
  if (parts.length > 0) return parts;
  return [
    profile.industry || 'Dedicated Local Service',
    profile.location ? `Serving ${profile.location}` : 'Fast Turnaround & Care',
    `${profile.brandTone || 'Friendly'} Experience`,
  ];
}

function buildDefaultCopyFromProfile(profile: BusinessProfile) {
  const leadOffering =
    profile.servicesAndPricing.split(',')[0]?.trim() ||
    profile.industry ||
    'Featured Service';
  return {
    badgeText: 'LIMITED-TIME OFFER',
    headline: leadOffering,
    subheadline: profile.businessName
      ? `${profile.industry || 'Trusted local service'} by ${profile.businessName} in ${
          profile.location || 'your area'
        }.`
      : 'Complete My Business Setup above to personalize this flyer.',
    bulletsText: deriveProfileBullets(profile).join('\n'),
    ctaText: 'Book or Claim Offer',
    footerContact:
      [profile.businessName, profile.location].filter(Boolean).join(' · ') ||
      'Your Business Name · City',
  };
}

export function PromoStudioTool({
  profile,
  isPro,
  draftRevision = 0,
  onRequireUpgrade,
}: PromoStudioToolProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const hasMountedRef = useRef(false);

  const initialDraft = readStorageJson<FlyerDraft | null>(STORAGE_KEYS.draftFlyer, null);
  const profileDefaults = buildDefaultCopyFromProfile(profile);

  const [format, setFormat] = useState<FormatId>(initialDraft?.format ?? 'post');
  const [template, setTemplate] = useState<LayoutTemplate>(initialDraft?.template ?? 'split');
  const [presetId, setPresetId] = useState<string>(
    initialDraft?.presetId ?? BACKGROUND_PRESETS[0].id
  );

  // Uploaded photo
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(
    initialDraft?.photoDataUrl ?? null
  );
  const [photoName, setPhotoName] = useState<string | null>(initialDraft?.photoName ?? null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Copy fields initialized from saved draft or active BusinessProfile
  const [badgeText, setBadgeText] = useState(
    initialDraft?.badgeText ?? profileDefaults.badgeText
  );
  const [headline, setHeadline] = useState(
    initialDraft?.headline ?? profileDefaults.headline
  );
  const [subheadline, setSubheadline] = useState(
    initialDraft?.subheadline ?? profileDefaults.subheadline
  );
  const [bulletsText, setBulletsText] = useState(
    initialDraft?.bulletsText ?? profileDefaults.bulletsText
  );
  const [ctaText, setCtaText] = useState(initialDraft?.ctaText ?? profileDefaults.ctaText);
  const [footerContact, setFooterContact] = useState(
    initialDraft?.footerContact ?? profileDefaults.footerContact
  );

  // AI Write Flyer Copy state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Restore saved image object whenever photoDataUrl is present on load or restore
  useEffect(() => {
    if (!photoDataUrl) {
      setLoadedImg(null);
      return;
    }
    const img = new Image();
    img.onload = () => setLoadedImg(img);
    img.onerror = () => setLoadedImg(null);
    img.src = photoDataUrl;
  }, [photoDataUrl]);

  // Reload draft if user restores a backup file
  useEffect(() => {
    if (draftRevision === 0) return;
    const restored = readStorageJson<FlyerDraft | null>(STORAGE_KEYS.draftFlyer, null);
    if (restored) {
      setFormat(restored.format ?? 'post');
      setTemplate(restored.template ?? 'split');
      setPresetId(restored.presetId ?? BACKGROUND_PRESETS[0].id);
      setBadgeText(restored.badgeText ?? 'LIMITED-TIME OFFER');
      setHeadline(restored.headline ?? profileDefaults.headline);
      setSubheadline(restored.subheadline ?? profileDefaults.subheadline);
      setBulletsText(restored.bulletsText ?? profileDefaults.bulletsText);
      setCtaText(restored.ctaText ?? 'Book or Claim Offer');
      setFooterContact(restored.footerContact ?? profileDefaults.footerContact);
      setPhotoDataUrl(restored.photoDataUrl ?? null);
      setPhotoName(restored.photoName ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftRevision]);

  // Auto-save Promo Flyer draft on every change
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const draftToSave: FlyerDraft = {
      format,
      template,
      presetId,
      badgeText,
      headline,
      subheadline,
      bulletsText,
      ctaText,
      footerContact,
      photoDataUrl:
        photoDataUrl && photoDataUrl.length < 1_800_000 ? photoDataUrl : null,
      photoName: photoDataUrl && photoDataUrl.length < 1_800_000 ? photoName : null,
    };
    writeStorageJson(STORAGE_KEYS.draftFlyer, draftToSave, true);
  }, [
    format,
    template,
    presetId,
    badgeText,
    headline,
    subheadline,
    bulletsText,
    ctaText,
    footerContact,
    photoDataUrl,
    photoName,
  ]);

  const handleResetToProfile = () => {
    const fresh = buildDefaultCopyFromProfile(profile);
    setBadgeText(fresh.badgeText);
    setHeadline(fresh.headline);
    setSubheadline(fresh.subheadline);
    setBulletsText(fresh.bulletsText);
    setCtaText(fresh.ctaText);
    setFooterContact(fresh.footerContact);
  };

  const activePreset =
    BACKGROUND_PRESETS.find((p) => p.id === presetId) ?? BACKGROUND_PRESETS[0];

  const handlePhotoSelect = (file: File | null | undefined) => {
    if (!file) return;
    setPhotoError(null);
    const valid = /\.(jpe?g|png|webp)$/i.test(file.name) ||
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase());
    if (!valid) {
      setPhotoError('Please upload a .jpg, .png, or .webp image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        setLoadedImg(img);
        setPhotoDataUrl(dataUrl);
        setPhotoName(file.name);
      };
      img.onerror = () => setPhotoError('Could not load that image file.');
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleAiWriteCopy = async () => {
    if (!isPro) {
      onRequireUpgrade('AI Write Flyer Copy');
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const copy = await generateToolOutput<FlyerCopyResult>('flyer_copy', profile, {
        campaignIdea: headline,
      });
      setBadgeText(copy.badgeText);
      setHeadline(copy.headline);
      setSubheadline(copy.subheadline);
      setBulletsText(copy.bullets.slice(0, 3).join('\n'));
      setCtaText(copy.ctaText);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to write flyer copy.');
    } finally {
      setAiLoading(false);
    }
  };

  // High-resolution Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const spec = FORMATS[format];
    canvas.width = spec.width;
    canvas.height = spec.height;
    const W = spec.width;
    const H = spec.height;
    const pad = Math.round(W * 0.075);
    const bullets = bulletsText
      .split('\n')
      .map((b) => b.trim())
      .filter(Boolean)
      .slice(0, 3);

    const bizTitle = (profile.businessName || 'YOUR BUSINESS').toUpperCase();

    if (template === 'split') {
      // TEMPLATE A: Modern Split Hero
      const isTall = format !== 'post';
      const splitX = isTall ? 0 : Math.round(W * 0.46);
      const splitY = isTall ? Math.round(H * 0.42) : 0;
      const photoW = isTall ? W : splitX;
      const photoH = isTall ? splitY : H;

      // Content pane
      drawTexturedBackdrop(
        ctx,
        activePreset,
        isTall ? 0 : splitX,
        isTall ? splitY : 0,
        isTall ? W : W - splitX,
        isTall ? H - splitY : H
      );

      // Photo pane
      if (loadedImg) {
        drawCoverImage(ctx, loadedImg, 0, 0, photoW, photoH);
        const scrim = ctx.createLinearGradient(0, 0, photoW, photoH);
        scrim.addColorStop(0, 'rgba(4, 11, 24, 0.25)');
        scrim.addColorStop(1, 'rgba(4, 11, 24, 0.45)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, photoW, photoH);
      } else {
        // Curated graphic placeholder panel when no photo uploaded
        ctx.fillStyle = activePreset.accent;
        ctx.fillRect(0, 0, photoW, photoH);
        ctx.fillStyle = 'rgba(4, 11, 24, 0.14)';
        for (let r = 0; r < 6; r++) {
          ctx.beginPath();
          ctx.arc(photoW * 0.5, photoH * 0.5, (r + 1) * (photoW * 0.12), 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.fillStyle = activePreset.ctaText;
        ctx.font = `800 ${Math.round(W * 0.042)}px "Plus Jakarta Sans", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const brandLines = wrapLines(ctx, bizTitle, photoW * 0.78).slice(0, 3);
        const lh = Math.round(W * 0.052);
        const startY = photoH * 0.5 - ((brandLines.length - 1) * lh) / 2;
        brandLines.forEach((line, idx) => ctx.fillText(line, photoW * 0.5, startY + idx * lh));
        ctx.textAlign = 'left';
      }

      // Accent seam divider
      ctx.fillStyle = activePreset.accent;
      if (isTall) {
        ctx.fillRect(0, splitY - 4, W, 8);
      } else {
        ctx.fillRect(splitX - 4, 0, 8, H);
      }

      // Content area coordinates
      const cx = (isTall ? 0 : splitX) + Math.round(pad * 0.85);
      const cw = (isTall ? W : W - splitX) - Math.round(pad * 1.7);
      let cy = (isTall ? splitY : 0) + Math.round(pad * 0.9);

      ctx.fillStyle = activePreset.accent;
      ctx.font = `700 ${Math.round(W * 0.024)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'top';
      ctx.fillText(bizTitle, cx, cy);
      cy += Math.round(W * 0.048);

      if (badgeText.trim()) {
        ctx.font = `700 ${Math.round(W * 0.02)}px "JetBrains Mono", monospace`;
        const bt = badgeText.trim().toUpperCase();
        const bw = Math.min(cw, ctx.measureText(bt).width + 32);
        const bh = Math.round(W * 0.046);
        ctx.fillStyle = `${activePreset.accent}26`;
        ctx.strokeStyle = activePreset.accent;
        ctx.lineWidth = 2;
        drawRoundedRect(ctx, cx, cy, bw, bh, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = activePreset.accent;
        ctx.textBaseline = 'middle';
        ctx.fillText(bt, cx + 16, cy + bh / 2 + 1);
        cy += bh + Math.round(W * 0.036);
      }

      // Headline
      const hSize = Math.round(W * (isTall ? 0.056 : 0.048));
      ctx.font = `800 ${hSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = activePreset.text;
      ctx.textBaseline = 'top';
      const hLines = wrapLines(ctx, headline, cw).slice(0, 4);
      const hLH = Math.round(hSize * 1.15);
      hLines.forEach((l, i) => ctx.fillText(l, cx, cy + i * hLH));
      cy += hLines.length * hLH + Math.round(W * 0.032);

      // Bullets
      const bSize = Math.round(W * 0.026);
      ctx.font = `500 ${bSize}px "DM Sans", system-ui, sans-serif`;
      bullets.forEach((b) => {
        ctx.fillStyle = activePreset.accent;
        ctx.fillText('✓', cx, cy);
        ctx.fillStyle = activePreset.muted;
        const bl = wrapLines(ctx, b, cw - 34).slice(0, 2);
        bl.forEach((line, li) => ctx.fillText(line, cx + 32, cy + li * Math.round(bSize * 1.3)));
        cy += bl.length * Math.round(bSize * 1.3) + Math.round(W * 0.016);
      });

      // CTA & Footer anchored near bottom
      const footerY = H - Math.round(pad * 0.72);
      const ctaH = Math.round(W * 0.072);
      const ctaY = footerY - ctaH - Math.round(W * 0.045);
      ctx.font = `700 ${Math.round(W * 0.026)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const ctaW = Math.min(cw, Math.max(cw * 0.65, ctx.measureText(ctaText).width + 56));
      ctx.fillStyle = activePreset.accent;
      drawRoundedRect(ctx, cx, ctaY, ctaW, ctaH, 14);
      ctx.fill();
      ctx.fillStyle = activePreset.ctaText;
      ctx.textBaseline = 'middle';
      ctx.fillText(ctaText, cx + 28, ctaY + ctaH / 2 + 1);

      ctx.fillStyle = activePreset.muted;
      ctx.font = `500 ${Math.round(W * 0.021)}px "DM Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(footerContact, cx, footerY - Math.round(W * 0.01));
    } else if (template === 'luxury') {
      // TEMPLATE B: Full-Bleed Luxury Overlay
      if (loadedImg) {
        drawCoverImage(ctx, loadedImg, 0, 0, W, H);
        const scrim = ctx.createLinearGradient(0, 0, 0, H);
        scrim.addColorStop(0, 'rgba(4, 11, 24, 0.42)');
        scrim.addColorStop(0.55, 'rgba(4, 11, 24, 0.62)');
        scrim.addColorStop(1, 'rgba(4, 11, 24, 0.88)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      } else {
        drawTexturedBackdrop(ctx, activePreset, 0, 0, W, H);
      }

      // When using a photo, ensure crisp light text on dark scrim
      const cardText = loadedImg ? '#f8fafc' : activePreset.text;
      const cardMuted = loadedImg ? '#cbd5e1' : activePreset.muted;
      const cardFill = loadedImg
        ? 'rgba(15, 23, 42, 0.78)'
        : activePreset.isLight
          ? 'rgba(255, 255, 255, 0.90)'
          : 'rgba(15, 23, 42, 0.78)';

      // Top brand eyebrow
      ctx.fillStyle = activePreset.accent;
      ctx.font = `700 ${Math.round(W * 0.028)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(bizTitle, pad, pad);

      // Frosted luxury card anchored in lower-middle
      const cardX = pad;
      const cardW = W - pad * 2;
      const cardH = Math.round(H * (format === 'story' ? 0.52 : 0.62));
      const cardY = H - pad - cardH;

      ctx.fillStyle = cardFill;
      ctx.strokeStyle = `${activePreset.accent}66`;
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
      ctx.fill();
      ctx.stroke();

      const innerPad = Math.round(W * 0.055);
      let cy = cardY + innerPad;
      const cw = cardW - innerPad * 2;

      if (badgeText.trim()) {
        ctx.font = `700 ${Math.round(W * 0.022)}px "JetBrains Mono", monospace`;
        ctx.fillStyle = activePreset.accent;
        ctx.textBaseline = 'top';
        ctx.fillText(badgeText.trim().toUpperCase(), cardX + innerPad, cy);
        cy += Math.round(W * 0.044);
      }

      const hSize = Math.round(W * 0.06);
      ctx.font = `800 ${hSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = cardText;
      const hLines = wrapLines(ctx, headline, cw).slice(0, 3);
      const hLH = Math.round(hSize * 1.15);
      hLines.forEach((l, i) => ctx.fillText(l, cardX + innerPad, cy + i * hLH));
      cy += hLines.length * hLH + Math.round(W * 0.028);

      const sSize = Math.round(W * 0.03);
      ctx.font = `400 ${sSize}px "DM Sans", system-ui, sans-serif`;
      ctx.fillStyle = cardMuted;
      const sLines = wrapLines(ctx, subheadline, cw).slice(0, 3);
      const sLH = Math.round(sSize * 1.4);
      sLines.forEach((l, i) => ctx.fillText(l, cardX + innerPad, cy + i * sLH));

      const footerY = cardY + cardH - innerPad - Math.round(W * 0.024);
      const ctaH = Math.round(W * 0.082);
      const ctaY = footerY - ctaH - Math.round(W * 0.045);
      ctx.font = `700 ${Math.round(W * 0.03)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const ctaW = Math.min(cw, Math.max(cw * 0.52, ctx.measureText(ctaText).width + 72));

      ctx.fillStyle = activePreset.accent;
      drawRoundedRect(ctx, cardX + innerPad, ctaY, ctaW, ctaH, 16);
      ctx.fill();
      ctx.fillStyle = activePreset.ctaText;
      ctx.textBaseline = 'middle';
      ctx.fillText(ctaText, cardX + innerPad + 36, ctaY + ctaH / 2 + 1);

      ctx.fillStyle = cardMuted;
      ctx.font = `500 ${Math.round(W * 0.022)}px "DM Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(footerContact, cardX + innerPad, footerY);
    } else {
      // TEMPLATE C: Bold Flash-Sale Poster
      if (loadedImg) {
        drawCoverImage(ctx, loadedImg, 0, 0, W, H);
        ctx.fillStyle = 'rgba(4, 11, 24, 0.72)';
        ctx.fillRect(0, 0, W, H);
      } else {
        drawTexturedBackdrop(ctx, activePreset, 0, 0, W, H);
      }

      const posterText = loadedImg ? '#f8fafc' : activePreset.text;
      const posterMuted = loadedImg ? '#e2e8f0' : activePreset.muted;

      // Crisp poster border
      ctx.strokeStyle = activePreset.accent;
      ctx.lineWidth = 8;
      drawRoundedRect(ctx, pad * 0.55, pad * 0.55, W - pad * 1.1, H - pad * 1.1, 24);
      ctx.stroke();

      let cy = pad;
      // Top discount banner pill
      if (badgeText.trim()) {
        ctx.font = `800 ${Math.round(W * 0.03)}px "JetBrains Mono", monospace`;
        const bt = badgeText.trim().toUpperCase();
        const bw = Math.min(W - pad * 2, ctx.measureText(bt).width + 64);
        const bh = Math.round(W * 0.075);
        ctx.fillStyle = activePreset.accent;
        drawRoundedRect(ctx, pad, cy, bw, bh, 14);
        ctx.fill();
        ctx.fillStyle = activePreset.ctaText;
        ctx.textBaseline = 'middle';
        ctx.fillText(bt, pad + 32, cy + bh / 2 + 1);
        cy += bh + Math.round(W * 0.05);
      }

      // Oversized Headline
      const hSize = Math.round(W * (format === 'story' ? 0.082 : 0.076));
      ctx.font = `800 ${hSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = posterText;
      ctx.textBaseline = 'top';
      const hLines = wrapLines(ctx, headline, W - pad * 2).slice(0, 3);
      const hLH = Math.round(hSize * 1.1);
      hLines.forEach((l, i) => ctx.fillText(l, pad, cy + i * hLH));
      cy += hLines.length * hLH + Math.round(W * 0.04);

      // Subheadline
      const sSize = Math.round(W * 0.034);
      ctx.font = `500 ${sSize}px "DM Sans", system-ui, sans-serif`;
      ctx.fillStyle = posterMuted;
      const sLines = wrapLines(ctx, subheadline, W - pad * 2).slice(0, 2);
      sLines.forEach((l, i) => ctx.fillText(l, pad, cy + i * Math.round(sSize * 1.38)));
      cy += sLines.length * Math.round(sSize * 1.38) + Math.round(W * 0.045);

      // Bullet Highlights
      const bSize = Math.round(W * 0.028);
      ctx.font = `600 ${bSize}px "DM Sans", system-ui, sans-serif`;
      bullets.forEach((b) => {
        ctx.fillStyle = activePreset.accent;
        ctx.fillText('●', pad, cy);
        ctx.fillStyle = posterText;
        ctx.fillText(b, pad + 34, cy);
        cy += Math.round(bSize * 1.65);
      });

      // Full-Width Poster Footer Bar
      const barH = Math.round(W * 0.14);
      const barY = H - pad * 0.55 - barH;
      ctx.fillStyle = activePreset.accent;
      ctx.fillRect(pad * 0.55, barY, W - pad * 1.1, barH);

      ctx.fillStyle = activePreset.ctaText;
      ctx.font = `800 ${Math.round(W * 0.036)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(ctaText, pad, barY + Math.round(barH * 0.2));

      ctx.font = `600 ${Math.round(W * 0.024)}px "DM Sans", system-ui, sans-serif`;
      ctx.fillText(footerContact, pad, barY + Math.round(barH * 0.58));
    }
  }, [
    format,
    template,
    activePreset,
    loadedImg,
    profile.businessName,
    badgeText,
    headline,
    subheadline,
    bulletsText,
    ctaText,
    footerContact,
  ]);

  const handleDownloadPng = () => {
    if (!isPro) {
      onRequireUpgrade('Promo Flyer & Social Graphic Studio');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      setAiError('Preview canvas is not ready yet. Please try again.');
      return;
    }
    try {
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const safeName = (profile.businessName || 'bizpilot-promo')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      link.download = `${safeName || 'bizpilot'}-${format}-${template}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setAiError('Unable to export PNG on this device. Try removing the photo or using another browser.');
    }
  };

  if (!isPro) {
    return (
      <div className="glass-card rounded-2xl p-6 sm:p-8 max-w-3xl mx-auto text-center space-y-5 animate-enter">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <ImageIcon className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Lock className="w-3.5 h-3.5" />
            <span>BizPilot Plus Exclusive · Tool #7</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            1-Click Promo Flyer &amp; Social Graphic Studio
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
            Upload your own product or work photos, choose from 3 designer flyer layouts and curated studio textures, auto-write copy with AI, and download crisp high-res PNGs tailored exclusively for{' '}
            <strong className="text-slate-900 dark:text-white">
              {profile.businessName || 'your business'}
            </strong>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRequireUpgrade('1-Click Promo Flyer & Social Graphic Studio')}
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 ease-out cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Upgrade to BizPilot Plus — $10/month</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-enter">
      <div className="glass-card rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800/80">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
              Promo Flyer &amp; Social Graphic Studio
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Exclusive to{' '}
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                {profile.businessName || 'Your Business'}
              </span>{' '}
              · Upload your own photo, choose a designer template, and download high-res PNGs.
            </p>
          </div>

          <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetToProfile}
              title="Re-fill copy from your active Business Setup"
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Copy
            </button>

            <button
              type="button"
              disabled={aiLoading}
              onClick={handleAiWriteCopy}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {aiLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Writing Copy...
                </>
              ) : (
                <>
                  <Wand2 className="w-3.5 h-3.5" />
                  AI Write Flyer Copy
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download High-Res PNG
            </button>
          </div>
        </div>

        {aiError && (
          <div
            role="alert"
            className="mt-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-200 rounded-xl px-4 py-3 text-xs"
          >
            {aiError}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Controls Column */}
          <div className="xl:col-span-6 space-y-5">
            {/* Format Switcher */}
            <div>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                1. Graphic Size &amp; Format
              </span>
              <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                {(Object.keys(FORMATS) as FormatId[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormat(key)}
                    className={`min-h-[40px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out cursor-pointer text-left ${
                      format === key
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {FORMATS[key].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Designer Layout Templates */}
            <div>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                2. Designer Layout Template
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'split',
                      title: 'Modern Split Hero',
                      desc: 'Photo half + offer bullets',
                    },
                    {
                      id: 'luxury',
                      title: 'Full-Bleed Luxury',
                      desc: 'Full photo + frosted card',
                    },
                    {
                      id: 'poster',
                      title: 'Flash-Sale Poster',
                      desc: 'Bold type + CTA footer',
                    },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTemplate(item.id)}
                    className={`p-3 rounded-xl border text-left transition-all duration-200 ease-out cursor-pointer ${
                      template === item.id
                        ? 'border-emerald-500 bg-emerald-500/12 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700/80 hover:border-emerald-400/60'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-50">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.desc}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Photo Upload + Curated Background Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  3. Upload Product / Work Photo
                </span>
                {!loadedImg ? (
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-full px-3.5 py-3 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-left flex items-center gap-3 hover:border-emerald-500/70 bg-slate-50/70 dark:bg-[#040b18]/60 transition-all duration-200 ease-out cursor-pointer"
                  >
                    <UploadCloud className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        Choose .jpg, .png, or .webp
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Auto-contrasted behind text
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="px-3 py-2.5 border border-emerald-500/40 bg-emerald-500/10 rounded-xl flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-emerald-800 dark:text-emerald-200 truncate">
                      {photoName}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setLoadedImg(null);
                        setPhotoDataUrl(null);
                        setPhotoName(null);
                        if (photoInputRef.current) photoInputRef.current.value = '';
                      }}
                      className="text-xs text-red-600 dark:text-red-300 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                )}
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                  className="hidden"
                />
                {photoError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{photoError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                  4. Curated Aesthetic Palette
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {BACKGROUND_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPresetId(p.id)}
                      className={`min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all duration-200 ease-out cursor-pointer ${
                        presetId === p.id
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/40"
                        style={{ backgroundColor: p.accent }}
                      />
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Editable Copy Fields */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="studio-badge"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Offer Badge
                  </label>
                  <input
                    id="studio-badge"
                    type="text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                  />
                </div>
                <div>
                  <label
                    htmlFor="studio-cta"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Call-to-Action Button
                  </label>
                  <input
                    id="studio-cta"
                    type="text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="studio-headline"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Bold Offer Headline
                </label>
                <input
                  id="studio-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-sub"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Subheadline (Luxury &amp; Poster Layouts)
                </label>
                <input
                  id="studio-sub"
                  type="text"
                  value={subheadline}
                  onChange={(e) => setSubheadline(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-bullets"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Key Highlights (1 per line, up to 3)
                </label>
                <textarea
                  id="studio-bullets"
                  rows={3}
                  value={bulletsText}
                  onChange={(e) => setBulletsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="studio-footer"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Business Footer / Phone / Website
                </label>
                <input
                  id="studio-footer"
                  type="text"
                  value={footerContact}
                  onChange={(e) => setFooterContact(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Live High-Res Preview Column */}
          <div className="xl:col-span-6 flex flex-col items-center justify-center p-5 rounded-xl bg-slate-100/80 dark:bg-[#040b18]/60 border border-slate-200 dark:border-slate-800">
            <canvas
              ref={canvasRef}
              className={`w-full h-auto rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700/70 ${FORMATS[format].aspectClass}`}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
              Export Resolution · {FORMATS[format].width} × {FORMATS[format].height}px PNG
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
