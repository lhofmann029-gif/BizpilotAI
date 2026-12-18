import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
} from 'lucide-react';
import type { BusinessProfile, FlyerCopyResult } from '../../types';
import { generatePosterBackgroundImage, generateToolOutput } from '../../utils/api';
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
type LayoutTemplate = 'editorial' | 'brutalist' | 'glass' | 'arch';

interface BackgroundPreset {
  id: string;
  name: string;
  paper: string;
  ink: string;
  bg1: string;
  bg2: string;
  accent: string;
  accentSoft: string;
  text: string;
  muted: string;
  ctaText: string;
  isLight: boolean;
}

const FORMATS: Record<
  FormatId,
  {
    label: string;
    shortLabel: string;
    width: number;
    height: number;
    aspectRatio: '1:1' | '9:16' | '3:4';
    aspectClass: string;
  }
> = {
  post: {
    label: 'Instagram Square (1080×1080)',
    shortLabel: '1080×1080 Square',
    width: 1080,
    height: 1080,
    aspectRatio: '1:1',
    aspectClass: 'aspect-square max-w-[490px]',
  },
  story: {
    label: 'Story / Reel Cover (1080×1920)',
    shortLabel: '1080×1920 Story',
    width: 1080,
    height: 1920,
    aspectRatio: '9:16',
    aspectClass: 'aspect-[9/16] max-w-[330px]',
  },
  flyer: {
    label: 'Printable Flyer (8.5×11)',
    shortLabel: '8.5×11 Print Flyer',
    width: 1275,
    height: 1650,
    aspectRatio: '3:4',
    aspectClass: 'aspect-[1275/1650] max-w-[390px]',
  },
};

const LAYOUT_OPTIONS: Array<{
  id: LayoutTemplate;
  title: string;
  subtitle: string;
}> = [
  {
    id: 'editorial',
    title: 'Editorial Magazine Cover',
    subtitle: 'Serif display, hairline grid & framed center art',
  },
  {
    id: 'brutalist',
    title: 'Bold Brutalist / Street Poster',
    subtitle: 'Angled ribbon, halftone texture & starburst badge',
  },
  {
    id: 'glass',
    title: 'Frosted Glass Tech Card',
    subtitle: 'Full-bleed AI art, blur panel & feature pills',
  },
  {
    id: 'arch',
    title: 'Minimalist Luxury Arch',
    subtitle: 'Arch window, wide-tracked type & foil seal',
  },
];

const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'emerald-midnight',
    name: 'Emerald Midnight',
    paper: '#060d1b',
    ink: '#f8fafc',
    bg1: '#040b18',
    bg2: '#0f2847',
    accent: '#34d399',
    accentSoft: 'rgba(52, 211, 153, 0.16)',
    text: '#f8fafc',
    muted: '#cbd5e1',
    ctaText: '#040b18',
    isLight: false,
  },
  {
    id: 'atelier-ivory',
    name: 'Atelier Ivory',
    paper: '#f6f2ea',
    ink: '#14171c',
    bg1: '#f8f5ef',
    bg2: '#e7dfd1',
    accent: '#059669',
    accentSoft: 'rgba(5, 150, 105, 0.13)',
    text: '#111827',
    muted: '#4b5563',
    ctaText: '#ffffff',
    isLight: true,
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    paper: '#0b0a09',
    ink: '#fafaf9',
    bg1: '#09090b',
    bg2: '#23190f',
    accent: '#eab308',
    accentSoft: 'rgba(234, 179, 8, 0.16)',
    text: '#fafaf9',
    muted: '#d6d3d1',
    ctaText: '#09090b',
    isLight: false,
  },
  {
    id: 'crimson-ink',
    name: 'Street Crimson',
    paper: '#120d11',
    ink: '#fff1f2',
    bg1: '#180c12',
    bg2: '#3f1522',
    accent: '#fb7185',
    accentSoft: 'rgba(251, 113, 133, 0.18)',
    text: '#fff1f2',
    muted: '#fecdd3',
    ctaText: '#180c12',
    isLight: false,
  },
  {
    id: 'cobalt-print',
    name: 'Electric Cobalt',
    paper: '#f1f5f9',
    ink: '#09152b',
    bg1: '#eff6ff',
    bg2: '#dbeafe',
    accent: '#2563eb',
    accentSoft: 'rgba(37, 99, 235, 0.13)',
    text: '#0f172a',
    muted: '#334155',
    ctaText: '#ffffff',
    isLight: true,
  },
];

function normalizeTemplateId(raw?: string | null): LayoutTemplate {
  if (raw === 'editorial' || raw === 'brutalist' || raw === 'glass' || raw === 'arch') {
    return raw;
  }
  if (raw === 'split') return 'editorial';
  if (raw === 'poster') return 'brutalist';
  if (raw === 'luxury') return 'arch';
  return 'editorial';
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: unknown,
  maxWidth: number
): string[] {
  const safeText = String(text || '').trim();
  if (!safeText) return [];
  const words = safeText.split(/\s+/);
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
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawArchPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const r = w / 2;
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.arc(x + r, y + r, r, Math.PI, 0, false);
  ctx.lineTo(x + w, y + h);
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
  if (!img.width || !img.height) return;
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

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  align: 'left' | 'center' | 'right' = 'left'
) {
  const chars = Array.from(String(text || ''));
  if (chars.length === 0) return;
  const charWidths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    charWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, chars.length - 1) * spacing;

  let cursorX = x;
  if (align === 'center') cursorX = x - totalWidth / 2;
  else if (align === 'right') cursorX = x - totalWidth;

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += charWidths[i] + spacing;
  }
  ctx.textAlign = prevAlign;
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawDefaultRichBackdrop(
  ctx: CanvasRenderingContext2D,
  preset: BackgroundPreset,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
) {
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, preset.bg1);
  grad.addColorStop(1, preset.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  const shift = ((seed % 100) / 100) * 0.25;
  const g1 = ctx.createRadialGradient(
    x + w * (0.72 + shift * 0.4),
    y + h * 0.2,
    0,
    x + w * (0.72 + shift * 0.4),
    y + h * 0.2,
    w * 0.65
  );
  g1.addColorStop(0, `${preset.accent}52`);
  g1.addColorStop(1, `${preset.accent}00`);
  ctx.fillStyle = g1;
  ctx.fillRect(x, y, w, h);

  const g2 = ctx.createRadialGradient(
    x + w * (0.2 + shift * 0.3),
    y + h * 0.82,
    0,
    x + w * (0.2 + shift * 0.3),
    y + h * 0.82,
    w * 0.58
  );
  g2.addColorStop(0, `${preset.accent}36`);
  g2.addColorStop(1, `${preset.accent}00`);
  ctx.fillStyle = g2;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.strokeStyle = preset.isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(
      x + w * (0.5 + ((i % 2 === 0 ? 1 : -1) * 0.15)),
      y + h * 0.5,
      w * (0.18 + i * 0.11),
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawHalftoneGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  step = 26,
  radius = 2.6
) {
  ctx.save();
  ctx.fillStyle = color;
  for (let gx = step * 0.5; gx < w; gx += step) {
    for (let gy = step * 0.5; gy < h; gy += step) {
      ctx.beginPath();
      ctx.arc(gx, gy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function deriveProfileBullets(profile: BusinessProfile): string[] {
  const parts = String(profile?.servicesAndPricing || '')
    .split(',')
    .map((s) => String(s || '').trim())
    .filter(Boolean)
    .slice(0, 3);
  if (parts.length > 0) return parts;
  return [
    String(profile?.industry || '').trim() || 'Dedicated Local Service',
    String(profile?.location || '').trim()
      ? `Serving ${String(profile.location || '').trim()}`
      : 'Fast Turnaround & Care',
    `${String(profile?.brandTone || 'Friendly').trim()} Experience`,
  ];
}

function buildDefaultCopyFromProfile(profile: BusinessProfile) {
  const servicesRaw = String(profile?.servicesAndPricing || '');
  const leadOffering =
    String(servicesRaw.split(',')[0] || '').trim() ||
    String(profile?.industry || '').trim() ||
    'Signature Local Offer';
  const bizName = String(profile?.businessName || '').trim();
  const industry = String(profile?.industry || '').trim();
  const location = String(profile?.location || '').trim();

  return {
    badgeText: 'LIMITED-TIME OFFER',
    headline: leadOffering,
    subheadline: bizName
      ? `${industry || 'Trusted local craft'} by ${bizName} in ${location || 'your city'}.`
      : 'Complete My Business Setup above to personalize this poster.',
    bulletsText: deriveProfileBullets(profile).join('\n'),
    ctaText: 'Book or Claim Offer',
    footerContact:
      [bizName, location].filter(Boolean).join(' · ') || 'Your Business Name · City',
  };
}

function chooseLayoutForTone(tone: BusinessProfile['brandTone']): LayoutTemplate {
  switch (tone) {
    case 'Professional':
      return 'editorial';
    case 'Bold':
      return 'brutalist';
    case 'Witty':
      return 'arch';
    case 'Friendly':
    default:
      return 'glass';
  }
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
  const [template, setTemplate] = useState<LayoutTemplate>(() =>
    normalizeTemplateId(initialDraft?.template)
  );
  const [presetId, setPresetId] = useState<string>(
    String(initialDraft?.presetId || BACKGROUND_PRESETS[0].id)
  );
  const [artworkSeed, setArtworkSeed] = useState<number>(
    Number(initialDraft?.artworkSeed) || 104
  );

  // Uploaded OR AI-generated background image
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(
    initialDraft?.photoDataUrl ?? null
  );
  const [photoName, setPhotoName] = useState<string | null>(initialDraft?.photoName ?? null);
  const [artworkBadge, setArtworkBadge] = useState<string | null>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Copy fields initialized from saved draft or active BusinessProfile
  const [badgeText, setBadgeText] = useState(
    String(initialDraft?.badgeText ?? profileDefaults.badgeText)
  );
  const [headline, setHeadline] = useState(
    String(initialDraft?.headline ?? profileDefaults.headline)
  );
  const [subheadline, setSubheadline] = useState(
    String(initialDraft?.subheadline ?? profileDefaults.subheadline)
  );
  const [bulletsText, setBulletsText] = useState(
    String(initialDraft?.bulletsText ?? profileDefaults.bulletsText)
  );
  const [ctaText, setCtaText] = useState(
    String(initialDraft?.ctaText ?? profileDefaults.ctaText)
  );
  const [footerContact, setFooterContact] = useState(
    String(initialDraft?.footerContact ?? profileDefaults.footerContact)
  );

  // AI loading states
  const [aiLoading, setAiLoading] = useState(false);
  const [bgLoading, setBgLoading] = useState(false);
  const [autoDesignLoading, setAutoDesignLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Auto-generate initial bespoke artwork when Plus studio opens with no background image
  useEffect(() => {
    if (!isPro || photoDataUrl) return;
    let cancelled = false;
    void generatePosterBackgroundImage(profile, FORMATS[format].aspectRatio, artworkSeed).then(
      (art) => {
        if (!cancelled) {
          setPhotoDataUrl(art.dataUrl);
          setPhotoName(`${String(profile?.businessName || 'Studio').trim() || 'Studio'} Custom Art`);
          setArtworkBadge(
            art.source === 'gemini' ? 'Gemini AI Background' : 'Bespoke Studio Artwork'
          );
        }
      }
    );
    return () => {
      cancelled = true;
    };
    // Only seed when empty for Plus studio
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  // Load Image object whenever photoDataUrl changes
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
      setTemplate(normalizeTemplateId(restored.template));
      setPresetId(String(restored.presetId || BACKGROUND_PRESETS[0].id));
      setArtworkSeed(Number(restored.artworkSeed) || 104);
      setBadgeText(String(restored.badgeText ?? 'LIMITED-TIME OFFER'));
      setHeadline(String(restored.headline ?? profileDefaults.headline));
      setSubheadline(String(restored.subheadline ?? profileDefaults.subheadline));
      setBulletsText(String(restored.bulletsText ?? profileDefaults.bulletsText));
      setCtaText(String(restored.ctaText ?? 'Book or Claim Offer'));
      setFooterContact(String(restored.footerContact ?? profileDefaults.footerContact));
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
      artworkSeed,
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
    artworkSeed,
    badgeText,
    headline,
    subheadline,
    bulletsText,
    ctaText,
    footerContact,
    photoDataUrl,
    photoName,
  ]);

  const activePreset =
    BACKGROUND_PRESETS.find((p) => p.id === presetId) ?? BACKGROUND_PRESETS[0];

  const handleResetToProfile = () => {
    const fresh = buildDefaultCopyFromProfile(profile);
    setBadgeText(fresh.badgeText);
    setHeadline(fresh.headline);
    setSubheadline(fresh.subheadline);
    setBulletsText(fresh.bulletsText);
    setCtaText(fresh.ctaText);
    setFooterContact(fresh.footerContact);
  };

  const handlePhotoSelect = (file: File | null | undefined) => {
    if (!file) return;
    setPhotoError(null);
    const valid =
      /\.(jpe?g|png|webp)$/i.test(file.name) ||
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase());
    if (!valid) {
      setPhotoError('Please upload a .jpg, .png, or .webp image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        setLoadedImg(img);
        setPhotoDataUrl(dataUrl);
        setPhotoName(file.name);
        setArtworkBadge('Uploaded Business Photo');
      };
      img.onerror = () => setPhotoError('Could not load that image file.');
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateAiBackground = async () => {
    if (!isPro) {
      onRequireUpgrade('Generate Custom AI Background');
      return;
    }
    setBgLoading(true);
    setAiError(null);
    const nextSeed = Date.now() + Math.floor(Math.random() * 9999);
    setArtworkSeed(nextSeed);
    try {
      const art = await generatePosterBackgroundImage(
        profile,
        FORMATS[format].aspectRatio,
        nextSeed
      );
      setPhotoDataUrl(art.dataUrl);
      setPhotoName(
        art.source === 'gemini'
          ? `AI Studio Art (${String(profile?.industry || 'Custom').trim()})`
          : `Bespoke Graphic (${String(profile?.industry || 'Studio').trim()})`
      );
      setArtworkBadge(
        art.source === 'gemini' ? 'Gemini AI Generated Background' : 'Bespoke Studio Artwork'
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setBgLoading(false);
    }
  };

  const handleRemixDesign = () => {
    const currentIdx = LAYOUT_OPTIONS.findIndex((item) => item.id === template);
    const nextLayout = LAYOUT_OPTIONS[(currentIdx + 1) % LAYOUT_OPTIONS.length].id;
    const presetIdx = BACKGROUND_PRESETS.findIndex((p) => p.id === presetId);
    const nextPreset = BACKGROUND_PRESETS[(presetIdx + 1) % BACKGROUND_PRESETS.length].id;
    const nextSeed = artworkSeed + 37;

    setTemplate(nextLayout);
    setPresetId(nextPreset);
    setArtworkSeed(nextSeed);

    if (artworkBadge !== 'Uploaded Business Photo') {
      void generatePosterBackgroundImage(
        profile,
        FORMATS[format].aspectRatio,
        nextSeed
      ).then((art) => {
        if (art.source === 'procedural') {
          setPhotoDataUrl(art.dataUrl);
          setArtworkBadge('Bespoke Studio Artwork');
        }
      });
    }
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
        campaignIdea: String(headline || '').trim(),
      });
      setBadgeText(String(copy?.badgeText || 'LIMITED OFFER').trim());
      setHeadline(String(copy?.headline || headline).trim());
      setSubheadline(String(copy?.subheadline || subheadline).trim());
      setBulletsText((Array.isArray(copy?.bullets) ? copy.bullets : []).slice(0, 3).join('\n'));
      setCtaText(String(copy?.ctaText || 'Book Today').trim());
    } catch (err) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleAutoDesignPoster = async () => {
    if (!isPro) {
      onRequireUpgrade('Auto-Design Full Poster');
      return;
    }
    setAutoDesignLoading(true);
    setAiError(null);
    const nextSeed = Date.now() + Math.floor(Math.random() * 9999);
    setArtworkSeed(nextSeed);

    // Pick matching designer layout + fresh aesthetic palette
    const targetLayout =
      template === chooseLayoutForTone(profile.brandTone)
        ? LAYOUT_OPTIONS[(LAYOUT_OPTIONS.findIndex((o) => o.id === template) + 1) % LAYOUT_OPTIONS.length].id
        : chooseLayoutForTone(profile.brandTone);
    const palettePool = BACKGROUND_PRESETS.filter((p) => p.id !== presetId);
    const pickedPreset = palettePool[nextSeed % palettePool.length] ?? BACKGROUND_PRESETS[0];

    setTemplate(targetLayout);
    setPresetId(pickedPreset.id);

    try {
      const [copy, art] = await Promise.all([
        generateToolOutput<FlyerCopyResult>('flyer_copy', profile, {
          campaignIdea: String(headline || '').trim(),
        }),
        generatePosterBackgroundImage(profile, FORMATS[format].aspectRatio, nextSeed),
      ]);

      setBadgeText(String(copy?.badgeText || 'EXCLUSIVE OFFER').trim());
      setHeadline(String(copy?.headline || headline).trim());
      setSubheadline(String(copy?.subheadline || subheadline).trim());
      setBulletsText((Array.isArray(copy?.bullets) ? copy.bullets : []).slice(0, 3).join('\n'));
      setCtaText(String(copy?.ctaText || 'Claim Your Offer').trim());

      const bizName = String(profile?.businessName || '').trim();
      const loc = String(profile?.location || '').trim();
      if (bizName || loc) {
        setFooterContact([bizName, loc].filter(Boolean).join(' · '));
      }

      setPhotoDataUrl(art.dataUrl);
      setPhotoName(
        art.source === 'gemini'
          ? `AI Custom Poster Art (${String(profile?.businessName || 'Brand').trim()})`
          : `Bespoke Studio Artwork (${String(profile?.businessName || 'Brand').trim()})`
      );
      setArtworkBadge(
        art.source === 'gemini' ? 'Gemini AI Generated Background' : 'Bespoke Studio Artwork'
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setAutoDesignLoading(false);
    }
  };

  // High-Resolution 4-Architecture Designer Canvas Renderer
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
    const isTall = format !== 'post';

    const bullets = String(bulletsText || '')
      .split('\n')
      .map((b) => String(b || '').trim())
      .filter(Boolean)
      .slice(0, 3);

    const safeBizTitle = (String(profile?.businessName || '').trim() || 'YOUR BUSINESS').toUpperCase();
    const safeCity = (String(profile?.location || '').trim() || 'LOCAL EDITION').toUpperCase();
    const safeIndustry = (String(profile?.industry || '').trim() || 'STUDIO').toUpperCase();
    const safeBadge = String(badgeText || '').trim().toUpperCase();
    const safeHeadline = String(headline || '').trim() || 'Signature Local Offer';
    const safeSub = String(subheadline || '').trim();
    const safeCta = String(ctaText || '').trim() || 'Claim Offer';
    const safeFooter = String(footerContact || '').trim() || `${safeBizTitle} · ${safeCity}`;

    const monthStamp = new Date()
      .toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
      .toUpperCase();

    const drawVisualPane = (dx: number, dy: number, dw: number, dh: number) => {
      if (loadedImg) {
        drawCoverImage(ctx, loadedImg, dx, dy, dw, dh);
      } else {
        drawDefaultRichBackdrop(ctx, activePreset, dx, dy, dw, dh, artworkSeed);
      }
    };

    if (template === 'editorial') {
      // ======================================================================
      // ARCHITECTURE 1: EDITORIAL MAGAZINE COVER
      // Giant serif display typography, thin hairline grid borders,
      // corner issue/date stamps, and framed center photo cutout.
      // ======================================================================
      const margin = Math.round(W * 0.055);
      const innerW = W - margin * 2;
      const ground = activePreset.isLight ? activePreset.paper : '#080e1a';
      const ink = activePreset.isLight ? activePreset.ink : '#f8fafc';
      const mutedInk = activePreset.isLight ? '#475569' : '#94a3b8';
      const hairline = activePreset.isLight ? 'rgba(15, 23, 42, 0.24)' : 'rgba(248, 250, 252, 0.24)';

      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, W, H);

      // Subtle architectural grid lines
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(margin, margin, innerW, H - margin * 2);

      // Top corner issue / date stamps bar
      const stampBarH = Math.round(W * 0.048);
      const stampY = margin;
      ctx.beginPath();
      ctx.moveTo(margin, stampY + stampBarH);
      ctx.lineTo(W - margin, stampY + stampBarH);
      ctx.stroke();

      ctx.fillStyle = mutedInk;
      ctx.font = `600 ${Math.round(W * 0.017)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(`ISSUE NO. 04 · ${safeIndustry.slice(0, 22)}`, margin + 18, stampY + stampBarH / 2);
      ctx.textAlign = 'right';
      ctx.fillText(`${safeCity.slice(0, 18)} · ${monthStamp}`, W - margin - 18, stampY + stampBarH / 2);

      // Masthead Business Name + Giant Serif Headline
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      let cursorY = stampY + stampBarH + Math.round(W * 0.028);

      ctx.fillStyle = activePreset.accent;
      ctx.font = `700 ${Math.round(W * 0.021)}px "JetBrains Mono", monospace`;
      drawSpacedText(ctx, safeBizTitle.slice(0, 28), W / 2, cursorY, Math.round(W * 0.004), 'center');
      cursorY += Math.round(W * 0.042);

      const hSize = Math.round(W * (isTall ? 0.072 : 0.064));
      ctx.font = `800 ${hSize}px "Playfair Display", Georgia, serif`;
      ctx.fillStyle = ink;
      const hLines = wrapLines(ctx, safeHeadline, innerW - 44).slice(0, 2);
      const hLH = Math.round(hSize * 1.08);
      hLines.forEach((line, idx) => ctx.fillText(line, W / 2, cursorY + idx * hLH));
      cursorY += hLines.length * hLH + Math.round(W * 0.026);

      // Horizontal hairline divider above photo frame
      ctx.strokeStyle = hairline;
      ctx.beginPath();
      ctx.moveTo(margin, cursorY);
      ctx.lineTo(W - margin, cursorY);
      ctx.stroke();

      // Framed center photo cutout
      const bottomBandH = Math.round(H * (isTall ? 0.23 : 0.27));
      const framePad = Math.round(W * 0.028);
      const photoBoxX = margin + framePad;
      const photoBoxY = cursorY + framePad;
      const photoBoxW = innerW - framePad * 2;
      const photoBoxH = Math.max(
        Math.round(H * 0.24),
        H - margin - bottomBandH - framePad - photoBoxY
      );

      ctx.save();
      ctx.beginPath();
      ctx.rect(photoBoxX, photoBoxY, photoBoxW, photoBoxH);
      ctx.clip();
      drawVisualPane(photoBoxX, photoBoxY, photoBoxW, photoBoxH);
      ctx.restore();

      // Double matted frame outline + corner badge on photo
      ctx.strokeStyle = activePreset.accent;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(photoBoxX, photoBoxY, photoBoxW, photoBoxH);

      if (safeBadge) {
        ctx.font = `700 ${Math.round(W * 0.018)}px "JetBrains Mono", monospace`;
        const bw = Math.min(photoBoxW - 32, ctx.measureText(safeBadge).width + 36);
        const bh = Math.round(W * 0.044);
        ctx.fillStyle = ground;
        ctx.fillRect(photoBoxX + 16, photoBoxY + 16, bw, bh);
        ctx.strokeStyle = activePreset.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect(photoBoxX + 16, photoBoxY + 16, bw, bh);
        ctx.fillStyle = activePreset.accent;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(safeBadge, photoBoxX + 16 + bw / 2, photoBoxY + 16 + bh / 2);
      }

      // Bottom editorial two-column band
      const bandTop = H - margin - bottomBandH;
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(margin, bandTop);
      ctx.lineTo(W - margin, bandTop);
      const splitColX = margin + Math.round(innerW * 0.58);
      ctx.moveTo(splitColX, bandTop);
      ctx.lineTo(splitColX, H - margin);
      ctx.stroke();

      // Left column: Editorial bullets & subheadline
      const colPad = Math.round(W * 0.026);
      let leftY = bandTop + colPad;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      if (safeSub) {
        ctx.font = `italic 600 ${Math.round(W * 0.022)}px "Playfair Display", Georgia, serif`;
        ctx.fillStyle = ink;
        const sLines = wrapLines(ctx, safeSub, splitColX - margin - colPad * 2).slice(0, 2);
        sLines.forEach((l, idx) =>
          ctx.fillText(l, margin + colPad, leftY + idx * Math.round(W * 0.029))
        );
        leftY += sLines.length * Math.round(W * 0.029) + Math.round(W * 0.016);
      }

      ctx.font = `500 ${Math.round(W * 0.019)}px "DM Sans", system-ui, sans-serif`;
      bullets.forEach((b, idx) => {
        ctx.fillStyle = activePreset.accent;
        ctx.fillText(`0${idx + 1}.`, margin + colPad, leftY);
        ctx.fillStyle = mutedInk;
        const bl = wrapLines(ctx, b, splitColX - margin - colPad * 2 - 36).slice(0, 1);
        ctx.fillText(bl[0] || b, margin + colPad + 36, leftY);
        leftY += Math.round(W * 0.028);
      });

      // Right column: CTA button + footer contact
      const rightX = splitColX + colPad;
      const rightW = W - margin - splitColX - colPad * 2;
      const ctaH = Math.round(W * 0.068);
      const ctaY = bandTop + colPad;
      ctx.fillStyle = activePreset.accent;
      ctx.fillRect(rightX, ctaY, rightW, ctaH);
      ctx.fillStyle = activePreset.ctaText;
      ctx.font = `700 ${Math.round(W * 0.022)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(safeCta.slice(0, 24), rightX + rightW / 2, ctaY + ctaH / 2);

      ctx.fillStyle = mutedInk;
      ctx.font = `500 ${Math.round(W * 0.017)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const footLines = wrapLines(ctx, safeFooter, rightW).slice(0, 2);
      footLines.forEach((fl, i) =>
        ctx.fillText(fl, rightX, ctaY + ctaH + Math.round(W * 0.02) + i * Math.round(W * 0.024))
      );
    } else if (template === 'brutalist') {
      // ======================================================================
      // ARCHITECTURE 2: BOLD BRUTALIST / STREET POSTER
      // Angled kinetic ribbon banners, oversized chunky sans headlines,
      // halftone dot textures, and circular starburst offer badge.
      // ======================================================================
      const pad = Math.round(W * 0.06);
      drawVisualPane(0, 0, W, H);
      // Bold high-contrast dark duotone veil so street typography pops
      ctx.fillStyle = activePreset.isLight
        ? 'rgba(248, 250, 252, 0.82)'
        : 'rgba(6, 10, 18, 0.72)';
      ctx.fillRect(0, 0, W, H);

      // Halftone dot matrix overlay
      drawHalftoneGrid(
        ctx,
        W,
        H,
        activePreset.isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(255, 255, 255, 0.09)',
        28,
        2.8
      );

      // Brutalist outer frame
      ctx.strokeStyle = activePreset.text;
      ctx.lineWidth = 6;
      ctx.strokeRect(pad * 0.45, pad * 0.45, W - pad * 0.9, H - pad * 0.9);

      // Angled kinetic ribbon banner across upper strip
      ctx.save();
      ctx.translate(W / 2, Math.round(H * 0.11));
      ctx.rotate(-0.045);
      const ribbonW = W * 1.25;
      const ribbonH = Math.round(W * 0.072);
      ctx.fillStyle = activePreset.accent;
      ctx.fillRect(-ribbonW / 2, -ribbonH / 2, ribbonW, ribbonH);
      ctx.strokeStyle = activePreset.text;
      ctx.lineWidth = 4;
      ctx.strokeRect(-ribbonW / 2, -ribbonH / 2, ribbonW, ribbonH);

      ctx.fillStyle = activePreset.ctaText;
      ctx.font = `800 ${Math.round(W * 0.026)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const ticker = `${safeBizTitle}  ✦  ${safeCity}  ✦  ${safeIndustry}  ✦  ${safeBizTitle}`;
      ctx.fillText(ticker, 0, 1);
      ctx.restore();

      // Framed Brutalist Photo Cutout with solid hard drop-shadow
      const artY = Math.round(H * (isTall ? 0.19 : 0.2));
      const artW = Math.round(W * 0.56);
      const artH = Math.round(H * (isTall ? 0.24 : 0.28));
      const artX = pad;
      const shadowOffset = Math.round(W * 0.014);

      ctx.fillStyle = activePreset.accent;
      ctx.fillRect(artX + shadowOffset, artY + shadowOffset, artW, artH);
      ctx.save();
      ctx.beginPath();
      ctx.rect(artX, artY, artW, artH);
      ctx.clip();
      drawVisualPane(artX, artY, artW, artH);
      ctx.restore();
      ctx.strokeStyle = activePreset.text;
      ctx.lineWidth = 5;
      ctx.strokeRect(artX, artY, artW, artH);

      // High-Contrast Circular Starburst Offer Badge (Right of photo)
      const starCx = W - pad - Math.round(W * 0.15);
      const starCy = artY + Math.round(artH * 0.48);
      const starOuter = Math.round(W * 0.145);
      const starInner = Math.round(starOuter * 0.77);

      ctx.save();
      ctx.translate(starCx, starCy);
      ctx.rotate(0.14);
      drawStarburst(ctx, 6, 8, starOuter, starInner, 16);
      ctx.fillStyle = activePreset.text;
      ctx.fill();

      drawStarburst(ctx, 0, 0, starOuter, starInner, 16);
      ctx.fillStyle = activePreset.accent;
      ctx.fill();
      ctx.strokeStyle = activePreset.text;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.rotate(-0.22);
      ctx.fillStyle = activePreset.ctaText;
      const badgeFontSize = Math.round(W * 0.024);
      ctx.font = `800 ${badgeFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const starLines = wrapLines(ctx, safeBadge || 'HOT DEAL', starInner * 1.45).slice(0, 3);
      const starLH = Math.round(badgeFontSize * 1.15);
      const starStartY = -((starLines.length - 1) * starLH) / 2;
      starLines.forEach((sl, idx) => ctx.fillText(sl, 0, starStartY + idx * starLH));
      ctx.restore();

      // Oversized Chunky Sans Headline
      let cy = artY + artH + Math.round(W * 0.055);
      const hSize = Math.round(W * (isTall ? 0.088 : 0.08));
      ctx.font = `800 ${hSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const hLines = wrapLines(ctx, safeHeadline.toUpperCase(), W - pad * 2).slice(0, 3);
      const hLH = Math.round(hSize * 1.02);
      hLines.forEach((line, idx) => {
        const ly = cy + idx * hLH;
        ctx.fillStyle = activePreset.accent;
        ctx.fillText(line, pad + 5, ly + 5);
        ctx.fillStyle = activePreset.text;
        ctx.fillText(line, pad, ly);
      });
      cy += hLines.length * hLH + Math.round(W * 0.028);

      // Subheadline & brutalist feature strips
      if (safeSub) {
        const sSize = Math.round(W * 0.027);
        ctx.font = `600 ${sSize}px "DM Sans", system-ui, sans-serif`;
        ctx.fillStyle = activePreset.muted;
        const sLines = wrapLines(ctx, safeSub, W - pad * 2).slice(0, 2);
        sLines.forEach((l, i) => ctx.fillText(l, pad, cy + i * Math.round(sSize * 1.3)));
        cy += sLines.length * Math.round(sSize * 1.3) + Math.round(W * 0.028);
      }

      // Chunky bullet tags row
      ctx.font = `700 ${Math.round(W * 0.021)}px "JetBrains Mono", monospace`;
      let bx = pad;
      const tagH = Math.round(W * 0.044);
      bullets.forEach((b) => {
        const label = `// ${b}`.toUpperCase();
        const bw = Math.min(W - pad * 2, ctx.measureText(label).width + 26);
        if (bx + bw > W - pad) {
          bx = pad;
          cy += tagH + 10;
        }
        if (cy + tagH < H - Math.round(W * 0.19)) {
          ctx.fillStyle = activePreset.text;
          ctx.fillRect(bx + 4, cy + 4, bw, tagH);
          ctx.fillStyle = activePreset.isLight ? '#ffffff' : '#0b1120';
          ctx.fillRect(bx, cy, bw, tagH);
          ctx.strokeStyle = activePreset.text;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, cy, bw, tagH);
          ctx.fillStyle = activePreset.text;
          ctx.textBaseline = 'middle';
          ctx.fillText(label, bx + 13, cy + tagH / 2 + 1);
          ctx.textBaseline = 'top';
          bx += bw + 12;
        }
      });

      // Heavy Brutalist Bottom CTA Block
      const barH = Math.round(W * 0.13);
      const barY = H - pad * 0.45 - barH;
      ctx.fillStyle = activePreset.accent;
      ctx.fillRect(pad * 0.45, barY, W - pad * 0.9, barH);
      ctx.strokeStyle = activePreset.text;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(pad * 0.45, barY);
      ctx.lineTo(W - pad * 0.45, barY);
      ctx.stroke();

      ctx.fillStyle = activePreset.ctaText;
      ctx.font = `800 ${Math.round(W * 0.036)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(safeCta.toUpperCase(), pad, barY + Math.round(barH * 0.18));
      ctx.font = `700 ${Math.round(W * 0.02)}px "JetBrains Mono", monospace`;
      ctx.fillText(safeFooter.toUpperCase(), pad, barY + Math.round(barH * 0.6));
    } else if (template === 'glass') {
      // ======================================================================
      // ARCHITECTURE 3: FROSTED GLASS TECH / MODERN CARD
      // Full-bleed AI artwork, glowing accent lines, floating blurred
      // glassmorphism info panel, and clean pill-shaped feature tags.
      // ======================================================================
      const pad = Math.round(W * 0.068);
      drawVisualPane(0, 0, W, H);

      // Subtle atmospheric dark gradient vignette for luminous UI contrast
      const scrim = ctx.createLinearGradient(0, 0, 0, H);
      scrim.addColorStop(0, 'rgba(4, 11, 24, 0.36)');
      scrim.addColorStop(0.45, 'rgba(4, 11, 24, 0.25)');
      scrim.addColorStop(1, 'rgba(4, 11, 24, 0.78)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);

      // Glowing corner brackets & neon horizon accent line
      const bracket = Math.round(W * 0.055);
      ctx.save();
      ctx.strokeStyle = activePreset.accent;
      ctx.shadowColor = activePreset.accent;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3.5;

      // Top-left & top-right corner reticles
      ctx.beginPath();
      ctx.moveTo(pad, pad + bracket);
      ctx.lineTo(pad, pad);
      ctx.lineTo(pad + bracket, pad);
      ctx.moveTo(W - pad - bracket, pad);
      ctx.lineTo(W - pad, pad);
      ctx.lineTo(W - pad, pad + bracket);
      ctx.stroke();
      ctx.restore();

      // Top brand lockup + glowing pill badge
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#f8fafc';
      ctx.font = `700 ${Math.round(W * 0.025)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(safeBizTitle, pad + 18, pad + 16);
      ctx.fillStyle = activePreset.accent;
      ctx.font = `600 ${Math.round(W * 0.017)}px "JetBrains Mono", monospace`;
      ctx.fillText(`${safeCity} · ${safeIndustry}`, pad + 18, pad + Math.round(W * 0.048));

      // Floating Frosted Glassmorphism Info Panel
      const cardX = pad;
      const cardW = W - pad * 2;
      const cardH = Math.round(H * (isTall ? 0.49 : 0.57));
      const cardY = H - pad - cardH;

      // Simulated backdrop-filter blur inside clipped glass card
      ctx.save();
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
      ctx.clip();
      if (loadedImg && 'filter' in ctx) {
        ctx.filter = 'blur(26px) brightness(0.75)';
        drawCoverImage(ctx, loadedImg, -20, -20, W + 40, H + 40);
        ctx.filter = 'none';
      }
      ctx.fillStyle = 'rgba(8, 15, 30, 0.72)';
      ctx.fillRect(cardX, cardY, cardW, cardH);

      // Luminous top edge gradient reflection inside glass card
      const sheen = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.02)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(cardX, cardY, cardW, cardH);
      ctx.restore();

      // Glowing border around glass card
      ctx.save();
      ctx.strokeStyle = `${activePreset.accent}99`;
      ctx.shadowColor = activePreset.accent;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
      ctx.stroke();
      ctx.restore();

      const innerPad = Math.round(W * 0.052);
      const cw = cardW - innerPad * 2;
      let cy = cardY + innerPad;

      if (safeBadge) {
        ctx.font = `700 ${Math.round(W * 0.019)}px "JetBrains Mono", monospace`;
        const bw = Math.min(cw, ctx.measureText(safeBadge).width + 32);
        const bh = Math.round(W * 0.044);
        ctx.fillStyle = `${activePreset.accent}24`;
        ctx.strokeStyle = activePreset.accent;
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, cardX + innerPad, cy, bw, bh, bh / 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = activePreset.accent;
        ctx.textBaseline = 'middle';
        ctx.fillText(safeBadge, cardX + innerPad + 16, cy + bh / 2 + 1);
        cy += bh + Math.round(W * 0.028);
      }

      // Clean modern headline
      const hSize = Math.round(W * (isTall ? 0.058 : 0.054));
      ctx.font = `800 ${hSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'top';
      const hLines = wrapLines(ctx, safeHeadline, cw).slice(0, 3);
      const hLH = Math.round(hSize * 1.12);
      hLines.forEach((l, i) => ctx.fillText(l, cardX + innerPad, cy + i * hLH));
      cy += hLines.length * hLH + Math.round(W * 0.022);

      // Subheadline
      if (safeSub) {
        const sSize = Math.round(W * 0.025);
        ctx.font = `400 ${sSize}px "DM Sans", system-ui, sans-serif`;
        ctx.fillStyle = '#cbd5e1';
        const sLines = wrapLines(ctx, safeSub, cw).slice(0, 2);
        sLines.forEach((l, i) =>
          ctx.fillText(l, cardX + innerPad, cy + i * Math.round(sSize * 1.35))
        );
        cy += sLines.length * Math.round(sSize * 1.35) + Math.round(W * 0.026);
      }

      // Pill-shaped feature tags inside glass panel
      ctx.font = `600 ${Math.round(W * 0.02)}px "DM Sans", system-ui, sans-serif`;
      let pillX = cardX + innerPad;
      const pillH = Math.round(W * 0.044);
      const footerLineY = cardY + cardH - innerPad - Math.round(W * 0.02);
      const ctaH = Math.round(W * 0.074);
      const ctaY = footerLineY - ctaH - Math.round(W * 0.028);

      bullets.forEach((b) => {
        const pillW = Math.min(cw, ctx.measureText(b).width + 32);
        if (pillX + pillW > cardX + cardW - innerPad) {
          pillX = cardX + innerPad;
          cy += pillH + 10;
        }
        if (cy + pillH < ctaY - 12) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
          ctx.lineWidth = 1.5;
          drawRoundedRect(ctx, pillX, cy, pillW, pillH, pillH / 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.textBaseline = 'middle';
          ctx.fillText(b, pillX + 16, cy + pillH / 2 + 1);
          ctx.textBaseline = 'top';
          pillX += pillW + 10;
        }
      });

      // Glowing accent line above CTA
      ctx.fillStyle = activePreset.accent;
      drawRoundedRect(ctx, cardX + innerPad, ctaY, cw, ctaH, 16);
      ctx.fill();
      ctx.fillStyle = activePreset.ctaText;
      ctx.font = `700 ${Math.round(W * 0.028)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(safeCta, cardX + cardW / 2, ctaY + ctaH / 2 + 1);

      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 ${Math.round(W * 0.02)}px "DM Sans", system-ui, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(safeFooter, cardX + cardW / 2, footerLineY);
    } else {
      // ======================================================================
      // ARCHITECTURE 4: MINIMALIST LUXURY ARCH
      // Centered arch-framed photo window, generous whitespace/negative space,
      // wide-tracked uppercase subheadings, and a gold/emerald accent seal.
      // ======================================================================
      const margin = Math.round(W * 0.085);
      const ground = activePreset.isLight ? activePreset.paper : '#0c0b0a';
      const ink = activePreset.isLight ? '#18181b' : '#faf8f5';
      const mutedInk = activePreset.isLight ? '#52525b' : '#a8a29e';
      const sealColor =
        activePreset.id === 'atelier-ivory' || activePreset.id === 'obsidian-gold'
          ? '#c89b3c'
          : activePreset.accent;

      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, W, H);

      // Subtle perimeter frame with wide breathing whitespace
      ctx.strokeStyle = `${sealColor}55`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        Math.round(W * 0.036),
        Math.round(W * 0.036),
        W - Math.round(W * 0.072),
        H - Math.round(W * 0.072)
      );

      // Wide-tracked uppercase subheading at top
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = sealColor;
      ctx.font = `600 ${Math.round(W * 0.018)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      drawSpacedText(
        ctx,
        safeBizTitle.slice(0, 26),
        W / 2,
        Math.round(H * 0.068),
        Math.round(W * 0.008),
        'center'
      );

      ctx.fillStyle = mutedInk;
      ctx.font = `500 ${Math.round(W * 0.015)}px "JetBrains Mono", monospace`;
      drawSpacedText(
        ctx,
        `${safeCity.slice(0, 18)} · ${monthStamp}`,
        W / 2,
        Math.round(H * 0.098),
        Math.round(W * 0.005),
        'center'
      );

      // Centered Arch-Framed Photo Window
      const archW = Math.round(W * (isTall ? 0.58 : 0.44));
      const archH = Math.round(H * (isTall ? 0.4 : 0.43));
      const archX = Math.round((W - archW) / 2);
      const archY = Math.round(H * 0.145);

      ctx.save();
      drawArchPath(ctx, archX, archY, archW, archH);
      ctx.clip();
      drawVisualPane(archX, archY, archW, archH);
      ctx.restore();

      // Delicate double arch outline
      ctx.strokeStyle = sealColor;
      ctx.lineWidth = 2.5;
      drawArchPath(ctx, archX, archY, archW, archH);
      ctx.stroke();

      ctx.strokeStyle = `${sealColor}66`;
      ctx.lineWidth = 1.5;
      drawArchPath(ctx, archX - 10, archY - 10, archW + 20, archH + 10);
      ctx.stroke();

      // Gold / Emerald Embossed Circular Accent Seal on shoulder of arch
      const sealR = Math.round(W * 0.072);
      const sealCx = archX + archW - Math.round(sealR * 0.25);
      const sealCy = archY + archH - Math.round(sealR * 0.45);

      ctx.save();
      ctx.fillStyle = ground;
      ctx.beginPath();
      ctx.arc(sealCx, sealCy, sealR + 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = sealColor;
      ctx.beginPath();
      ctx.arc(sealCx, sealCy, sealR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = ground;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sealCx, sealCy, sealR - 8, 0, Math.PI * 2);
      ctx.stroke();

      // Seal monogram & text
      const initials = safeBizTitle
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .slice(0, 2) || 'BP';
      ctx.fillStyle = activePreset.isLight ? '#ffffff' : '#09090b';
      ctx.font = `700 ${Math.round(sealR * 0.56)}px "Playfair Display", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials, sealCx, sealCy - Math.round(sealR * 0.1));
      ctx.font = `700 ${Math.round(sealR * 0.2)}px "JetBrains Mono", monospace`;
      ctx.fillText(
        (safeBadge || 'EST. 2026').slice(0, 10),
        sealCx,
        sealCy + Math.round(sealR * 0.42)
      );
      ctx.restore();

      // Editorial Serif Headline + Negative Space below Arch
      let textY = archY + archH + Math.round(H * 0.048);
      const maxTextW = W - margin * 2;
      const hSize = Math.round(W * (isTall ? 0.058 : 0.054));
      ctx.font = `700 ${hSize}px "Playfair Display", Georgia, serif`;
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const hLines = wrapLines(ctx, safeHeadline, maxTextW).slice(0, 2);
      const hLH = Math.round(hSize * 1.12);
      hLines.forEach((l, i) => ctx.fillText(l, W / 2, textY + i * hLH));
      textY += hLines.length * hLH + Math.round(H * 0.02);

      if (safeSub) {
        const sSize = Math.round(W * 0.024);
        ctx.font = `400 ${sSize}px "DM Sans", system-ui, sans-serif`;
        ctx.fillStyle = mutedInk;
        const sLines = wrapLines(ctx, safeSub, maxTextW * 0.9).slice(0, 2);
        sLines.forEach((l, i) =>
          ctx.fillText(l, W / 2, textY + i * Math.round(sSize * 1.4))
        );
      }

      // Boutique framed CTA + wide-tracked footer
      const footY = H - Math.round(H * 0.072);
      const ctaH = Math.round(W * 0.064);
      const ctaY = footY - ctaH - Math.round(H * 0.032);
      ctx.font = `600 ${Math.round(W * 0.021)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      const ctaW = Math.min(maxTextW, Math.max(W * 0.36, ctx.measureText(safeCta.toUpperCase()).width + 84));
      const ctaX = Math.round((W - ctaW) / 2);

      ctx.strokeStyle = sealColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(ctaX, ctaY, ctaW, ctaH);
      ctx.fillStyle = ink;
      ctx.textBaseline = 'middle';
      drawSpacedText(
        ctx,
        safeCta.toUpperCase(),
        W / 2,
        ctaY + ctaH / 2 + 1,
        Math.round(W * 0.003),
        'center'
      );

      ctx.fillStyle = mutedInk;
      ctx.font = `500 ${Math.round(W * 0.017)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'top';
      drawSpacedText(
        ctx,
        safeFooter.toUpperCase().slice(0, 38),
        W / 2,
        footY,
        Math.round(W * 0.003),
        'center'
      );
    }
  }, [
    format,
    template,
    activePreset,
    loadedImg,
    artworkSeed,
    profile.businessName,
    profile.industry,
    profile.location,
    profile.brandTone,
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
      const safeName = (String(profile?.businessName || '').trim() || 'bizpilot-promo')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      link.download = `${safeName || 'bizpilot'}-${format}-${template}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setAiError(
        'Unable to export PNG on this device. Try removing the photo or using another browser.'
      );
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
            Auto-design unique agency-grade posters with custom AI-generated artwork, 4 distinct designer layouts (Editorial Magazine, Bold Brutalist, Frosted Glass, Luxury Arch), and instant high-res PNG downloads tailored for{' '}
            <strong className="text-slate-900 dark:text-white">
              {String(profile?.businessName || '').trim() || 'your business'}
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
                {String(profile?.businessName || '').trim() || 'Your Business'}
              </span>{' '}
              · 4 distinct graphic architectures, AI background art &amp; high-res PNG export.
            </p>
          </div>

          <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRemixDesign}
              title="Cycle layout architecture, color palette & artwork variation"
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Remix Design
            </button>

            <button
              type="button"
              disabled={autoDesignLoading || aiLoading || bgLoading}
              onClick={handleAutoDesignPoster}
              className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/40 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {autoDesignLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Auto-Designing...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Auto-Design Full Poster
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
            className="mt-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-200 rounded-xl px-4 py-3 text-xs font-medium"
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
                1. Export Size &amp; Format
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                {(Object.keys(FORMATS) as FormatId[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormat(key)}
                    className={`min-h-[40px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-md transition-all duration-200 ease-out cursor-pointer text-center ${
                      format === key
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {FORMATS[key].shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* 4 Distinct Designer Architectures */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Layers className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  2. Designer Poster Architecture
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {LAYOUT_OPTIONS.map((item) => (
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
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {item.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom AI Background + Upload Own Photo */}
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                3. Background Artwork &amp; Photo
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={bgLoading || autoDesignLoading}
                  onClick={handleGenerateAiBackground}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/20 text-left flex items-center gap-2.5 transition-all duration-200 ease-out cursor-pointer disabled:opacity-60"
                >
                  {bgLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Wand2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                      {bgLoading ? 'Creating Artwork...' : 'Generate Custom AI Background'}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                      Unique to {String(profile?.industry || 'your brand').trim()}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="min-h-[44px] px-3.5 py-2.5 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-left flex items-center gap-2.5 hover:border-emerald-500/70 bg-slate-50/70 dark:bg-[#040b18]/60 transition-all duration-200 ease-out cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      Upload Your Own Photo
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      .jpg, .png, or .webp
                    </div>
                  </div>
                </button>
              </div>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={(e) => handlePhotoSelect(e.target.files?.[0])}
                className="hidden"
              />

              {photoName && loadedImg && (
                <div className="px-3 py-2 border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#040b18]/70 rounded-lg flex items-center justify-between gap-2">
                  <div className="min-w-0 text-xs text-slate-700 dark:text-slate-200 truncate">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {artworkBadge || 'Active Visual'}
                    </span>
                    <span className="mx-1.5 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span>{photoName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLoadedImg(null);
                      setPhotoDataUrl(null);
                      setPhotoName(null);
                      setArtworkBadge(null);
                      if (photoInputRef.current) photoInputRef.current.value = '';
                    }}
                    className="text-xs text-red-600 dark:text-red-300 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              )}

              {photoError && (
                <p className="text-xs text-red-600 dark:text-red-400">{photoError}</p>
              )}
            </div>

            {/* Curated Color Mood */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                4. Color &amp; Ink Palette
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

            {/* Editable Copy Fields + AI Copy Action */}
            <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  5. Poster Copy &amp; Offer Details
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetToProfile}
                    className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-slate-100 dark:bg-slate-800/80 rounded-md cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                  <button
                    type="button"
                    disabled={aiLoading || autoDesignLoading}
                    onClick={handleAiWriteCopy}
                    className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 rounded-md cursor-pointer disabled:opacity-60"
                  >
                    {aiLoading ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Writing...
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3 h-3" />
                        AI Write Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="studio-badge"
                    className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                  >
                    Offer Badge / Stamp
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
                  Poster Display Headline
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
                  Subheadline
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
                  Feature Highlights (1 per line, up to 3)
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
          <div className="xl:col-span-6 flex flex-col items-center justify-center p-4 sm:p-5 rounded-xl bg-slate-100/80 dark:bg-[#040b18]/60 border border-slate-200 dark:border-slate-800">
            <canvas
              ref={canvasRef}
              className={`w-full h-auto rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700/70 ${FORMATS[format].aspectClass}`}
            />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums text-center">
              {LAYOUT_OPTIONS.find((o) => o.id === template)?.title} · {FORMATS[format].width} ×{' '}
              {FORMATS[format].height}px PNG
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
