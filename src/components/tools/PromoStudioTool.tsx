import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Palette,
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
  extractColorsFromImage,
  getContrastTextColor,
  getMutedContrastColor,
  hexWithAlpha,
  isLightHex,
  normalizeHex,
  shiftHexBrightness,
} from '../../utils/colorExtractor';
import {
  readStorageJson,
  STORAGE_KEYS,
  writeStorageJson,
  type FlyerCustomColors,
  type FlyerDraft,
  type PosterImageLayer,
} from '../../utils/storage';

interface PromoStudioToolProps {
  profile: BusinessProfile;
  isPro: boolean;
  draftRevision?: number;
  onRequireUpgrade: (featureLabel?: string) => void;
}

type FormatId = 'post' | 'story' | 'flyer';
type LayoutTemplate = 'editorial' | 'brutalist' | 'glass' | 'arch';
type SwatchApplyTarget = 'accent' | 'background' | 'text';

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

interface DragInteractionState {
  layerId: string;
  mode: 'move' | 'resize' | 'rotate';
  startPointerX: number;
  startPointerY: number;
  startXRatio: number;
  startYRatio: number;
  startWidthRatio: number;
  startRotation: number;
  centerX: number;
  centerY: number;
  startDist: number;
  startAngle: number;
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

function buildResolvedPreset(
  basePreset: BackgroundPreset,
  customColors: FlyerCustomColors
): BackgroundPreset {
  if (!customColors.enabled) return basePreset;
  const bg = normalizeHex(customColors.backgroundColor, basePreset.paper);
  const accent = normalizeHex(customColors.accentColor, basePreset.accent);
  const text = normalizeHex(customColors.textColor, basePreset.text);
  const lightBg = isLightHex(bg);

  return {
    id: 'custom',
    name: 'Custom Palette',
    paper: bg,
    ink: text,
    bg1: bg,
    bg2: shiftHexBrightness(bg, lightBg ? -22 : 24),
    accent,
    accentSoft: hexWithAlpha(accent, 0.16),
    text,
    muted: getMutedContrastColor(bg, text),
    ctaText: getContrastTextColor(accent),
    isLight: lightBg,
  };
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
  g1.addColorStop(0, hexWithAlpha(preset.accent, 0.32));
  g1.addColorStop(1, hexWithAlpha(preset.accent, 0));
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
  g2.addColorStop(0, hexWithAlpha(preset.accent, 0.22));
  g2.addColorStop(1, hexWithAlpha(preset.accent, 0));
  ctx.fillStyle = g2;
  ctx.fillRect(x, y, w, h);

  ctx.save();
  ctx.strokeStyle = preset.isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(
      x + w * (0.5 + (i % 2 === 0 ? 1 : -1) * 0.15),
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

function getLayerGeometry(layer: PosterImageLayer, W: number, H: number) {
  const cx = layer.xRatio * W;
  const cy = layer.yRatio * H;
  const lw = Math.max(40, layer.widthRatio * W);
  const lh = Math.max(40, lw * (layer.aspectRatio || 1));
  const rad = ((layer.rotation || 0) * Math.PI) / 180;
  const rotStem = Math.round(W * 0.045);
  return { cx, cy, lw, lh, rad, rotStem };
}

function localToCanvasPoint(
  cx: number,
  cy: number,
  rad: number,
  lx: number,
  ly: number
): { x: number; y: number } {
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  };
}

function canvasToLocalPoint(
  cx: number,
  cy: number,
  rad: number,
  px: number,
  py: number
): { lx: number; ly: number } {
  const dx = px - cx;
  const dy = py - cy;
  const cos = Math.cos(-rad);
  const sin = Math.sin(-rad);
  return {
    lx: dx * cos - dy * sin,
    ly: dx * sin + dy * cos,
  };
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
    case 'Bold & Friendly':
      return 'brutalist';
    case 'Witty':
      return 'arch';
    case 'Friendly':
    default:
      return 'glass';
  }
}

async function normalizeUploadedImageFile(
  file: File
): Promise<{ dataUrl: string; aspectRatio: number; img: HTMLImageElement }> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode image file.'));
    el.src = rawDataUrl;
  });

  const aspectRatio = img.height && img.width ? img.height / img.width : 1;
  const maxDim = 1500;
  if (img.width <= maxDim && img.height <= maxDim) {
    return { dataUrl: rawDataUrl, aspectRatio, img };
  }

  // Downscale very large mobile photos to keep canvas drag 60fps & storage light
  const scale = maxDim / Math.max(img.width, img.height);
  const targetW = Math.round(img.width * scale);
  const targetH = Math.round(img.height * scale);
  const offscreen = document.createElement('canvas');
  offscreen.width = targetW;
  offscreen.height = targetH;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return { dataUrl: rawDataUrl, aspectRatio, img };
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const isAlphaFormat =
    file.type === 'image/png' || file.type === 'image/webp' || /\.(png|webp)$/i.test(file.name);
  const compressedUrl = offscreen.toDataURL(
    isAlphaFormat ? 'image/png' : 'image/jpeg',
    isAlphaFormat ? undefined : 0.9
  );

  const resizedImg = await new Promise<HTMLImageElement>((resolve) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => resolve(img);
    el.src = compressedUrl;
  });

  return { dataUrl: compressedUrl, aspectRatio, img: resizedImg };
}

interface RenderPosterParams {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  isTall: boolean;
  template: LayoutTemplate;
  activePreset: BackgroundPreset;
  loadedBgImg: HTMLImageElement | null;
  artworkSeed: number;
  profile: BusinessProfile;
  badgeText: string;
  headline: string;
  subheadline: string;
  bulletsText: string;
  ctaText: string;
  footerContact: string;
  layers: PosterImageLayer[];
  layerImages: Record<string, HTMLImageElement>;
  selectedLayerId: string | null;
  showSelectionHandles: boolean;
}

function renderPosterCanvas(params: RenderPosterParams) {
  const {
    ctx,
    W,
    H,
    isTall,
    template,
    activePreset,
    loadedBgImg,
    artworkSeed,
    profile,
    badgeText,
    headline,
    subheadline,
    bulletsText,
    ctaText,
    footerContact,
    layers,
    layerImages,
    selectedLayerId,
    showSelectionHandles,
  } = params;

  ctx.clearRect(0, 0, W, H);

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
    if (loadedBgImg) {
      drawCoverImage(ctx, loadedBgImg, dx, dy, dw, dh);
    } else {
      drawDefaultRichBackdrop(ctx, activePreset, dx, dy, dw, dh, artworkSeed);
    }
  };

  if (template === 'editorial') {
    const margin = Math.round(W * 0.055);
    const innerW = W - margin * 2;
    const ground = activePreset.paper;
    const ink = activePreset.ink;
    const mutedInk = activePreset.muted;
    const hairline = hexWithAlpha(ink, 0.24);

    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = hairline;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(margin, margin, innerW, H - margin * 2);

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

    ctx.strokeStyle = hairline;
    ctx.beginPath();
    ctx.moveTo(margin, cursorY);
    ctx.lineTo(W - margin, cursorY);
    ctx.stroke();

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
    const pad = Math.round(W * 0.06);
    drawVisualPane(0, 0, W, H);
    ctx.fillStyle = hexWithAlpha(activePreset.bg1, activePreset.isLight ? 0.84 : 0.72);
    ctx.fillRect(0, 0, W, H);

    drawHalftoneGrid(ctx, W, H, hexWithAlpha(activePreset.text, 0.09), 28, 2.8);

    ctx.strokeStyle = activePreset.text;
    ctx.lineWidth = 6;
    ctx.strokeRect(pad * 0.45, pad * 0.45, W - pad * 0.9, H - pad * 0.9);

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

    if (safeSub) {
      const sSize = Math.round(W * 0.027);
      ctx.font = `600 ${sSize}px "DM Sans", system-ui, sans-serif`;
      ctx.fillStyle = activePreset.muted;
      const sLines = wrapLines(ctx, safeSub, W - pad * 2).slice(0, 2);
      sLines.forEach((l, i) => ctx.fillText(l, pad, cy + i * Math.round(sSize * 1.3)));
      cy += sLines.length * Math.round(sSize * 1.3) + Math.round(W * 0.028);
    }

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
        ctx.fillStyle = activePreset.paper;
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
    const pad = Math.round(W * 0.068);
    drawVisualPane(0, 0, W, H);

    const scrim = ctx.createLinearGradient(0, 0, 0, H);
    scrim.addColorStop(0, hexWithAlpha(activePreset.bg1, 0.34));
    scrim.addColorStop(0.45, hexWithAlpha(activePreset.bg1, 0.2));
    scrim.addColorStop(1, hexWithAlpha(activePreset.bg1, 0.78));
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);

    const bracket = Math.round(W * 0.055);
    ctx.save();
    ctx.strokeStyle = activePreset.accent;
    ctx.shadowColor = activePreset.accent;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    ctx.moveTo(pad, pad + bracket);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + bracket, pad);
    ctx.moveTo(W - pad - bracket, pad);
    ctx.lineTo(W - pad, pad);
    ctx.lineTo(W - pad, pad + bracket);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = activePreset.text;
    ctx.font = `700 ${Math.round(W * 0.025)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(safeBizTitle, pad + 18, pad + 16);
    ctx.fillStyle = activePreset.accent;
    ctx.font = `600 ${Math.round(W * 0.017)}px "JetBrains Mono", monospace`;
    ctx.fillText(`${safeCity} · ${safeIndustry}`, pad + 18, pad + Math.round(W * 0.048));

    const cardX = pad;
    const cardW = W - pad * 2;
    const cardH = Math.round(H * (isTall ? 0.49 : 0.57));
    const cardY = H - pad - cardH;

    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
    ctx.clip();
    if (loadedBgImg && 'filter' in ctx) {
      ctx.filter = `blur(26px) brightness(${activePreset.isLight ? 1.05 : 0.78})`;
      drawCoverImage(ctx, loadedBgImg, -20, -20, W + 40, H + 40);
      ctx.filter = 'none';
    }
    ctx.fillStyle = hexWithAlpha(activePreset.bg1, 0.76);
    ctx.fillRect(cardX, cardY, cardW, cardH);

    const sheen = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = hexWithAlpha(activePreset.accent, 0.68);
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
      ctx.fillStyle = hexWithAlpha(activePreset.accent, 0.16);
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

    const hSize = Math.round(W * (isTall ? 0.058 : 0.054));
    ctx.font = `800 ${hSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = activePreset.text;
    ctx.textBaseline = 'top';
    const hLines = wrapLines(ctx, safeHeadline, cw).slice(0, 3);
    const hLH = Math.round(hSize * 1.12);
    hLines.forEach((l, i) => ctx.fillText(l, cardX + innerPad, cy + i * hLH));
    cy += hLines.length * hLH + Math.round(W * 0.022);

    if (safeSub) {
      const sSize = Math.round(W * 0.025);
      ctx.font = `400 ${sSize}px "DM Sans", system-ui, sans-serif`;
      ctx.fillStyle = activePreset.muted;
      const sLines = wrapLines(ctx, safeSub, cw).slice(0, 2);
      sLines.forEach((l, i) =>
        ctx.fillText(l, cardX + innerPad, cy + i * Math.round(sSize * 1.35))
      );
      cy += sLines.length * Math.round(sSize * 1.35) + Math.round(W * 0.026);
    }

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
        ctx.fillStyle = hexWithAlpha(activePreset.text, 0.09);
        ctx.strokeStyle = hexWithAlpha(activePreset.text, 0.24);
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, pillX, cy, pillW, pillH, pillH / 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = activePreset.text;
        ctx.textBaseline = 'middle';
        ctx.fillText(b, pillX + 16, cy + pillH / 2 + 1);
        ctx.textBaseline = 'top';
        pillX += pillW + 10;
      }
    });

    ctx.fillStyle = activePreset.accent;
    drawRoundedRect(ctx, cardX + innerPad, ctaY, cw, ctaH, 16);
    ctx.fill();
    ctx.fillStyle = activePreset.ctaText;
    ctx.font = `700 ${Math.round(W * 0.028)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(safeCta, cardX + cardW / 2, ctaY + ctaH / 2 + 1);

    ctx.fillStyle = activePreset.muted;
    ctx.font = `500 ${Math.round(W * 0.02)}px "DM Sans", system-ui, sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(safeFooter, cardX + cardW / 2, footerLineY);
  } else {
    const margin = Math.round(W * 0.085);
    const ground = activePreset.paper;
    const ink = activePreset.ink;
    const mutedInk = activePreset.muted;
    const sealColor =
      activePreset.id === 'atelier-ivory' || activePreset.id === 'obsidian-gold'
        ? '#c89b3c'
        : activePreset.accent;

    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = hexWithAlpha(sealColor, 0.35);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      Math.round(W * 0.036),
      Math.round(W * 0.036),
      W - Math.round(W * 0.072),
      H - Math.round(W * 0.072)
    );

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

    const archW = Math.round(W * (isTall ? 0.58 : 0.44));
    const archH = Math.round(H * (isTall ? 0.4 : 0.43));
    const archX = Math.round((W - archW) / 2);
    const archY = Math.round(H * 0.145);

    ctx.save();
    drawArchPath(ctx, archX, archY, archW, archH);
    ctx.clip();
    drawVisualPane(archX, archY, archW, archH);
    ctx.restore();

    ctx.strokeStyle = sealColor;
    ctx.lineWidth = 2.5;
    drawArchPath(ctx, archX, archY, archW, archH);
    ctx.stroke();

    ctx.strokeStyle = hexWithAlpha(sealColor, 0.42);
    ctx.lineWidth = 1.5;
    drawArchPath(ctx, archX - 10, archY - 10, archW + 20, archH + 10);
    ctx.stroke();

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

    const initials =
      safeBizTitle
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .slice(0, 2) || 'BP';
    ctx.fillStyle = getContrastTextColor(sealColor);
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

    const footY = H - Math.round(H * 0.072);
    const ctaH = Math.round(W * 0.064);
    const ctaY = footY - ctaH - Math.round(H * 0.032);
    ctx.font = `600 ${Math.round(W * 0.021)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const ctaW = Math.min(
      maxTextW,
      Math.max(W * 0.36, ctx.measureText(safeCta.toUpperCase()).width + 84)
    );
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

  // =========================================================================
  // INTERACTIVE FLOATING PHOTO / LOGO LAYERS (bottom-to-top Z-order)
  // =========================================================================
  for (const layer of layers) {
    const img = layerImages[layer.id];
    if (!img || !img.width || !img.height) continue;

    const { cx, cy, lw, lh, rad, rotStem } = getLayerGeometry(layer, W, H);
    const radius = layer.rounded ? Math.min(lw, lh) * 0.12 : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);

    // Drop shadow pass (clipped image or solid plate behind image)
    if (layer.shadow) {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
      ctx.shadowBlur = Math.round(W * 0.032);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.round(W * 0.014);
      ctx.fillStyle = 'rgba(0,0,0,0.92)';
      drawRoundedRect(ctx, -lw / 2, -lh / 2, lw, lh, radius);
      ctx.fill();
      ctx.restore();
    }

    // Clipped picture draw
    ctx.save();
    drawRoundedRect(ctx, -lw / 2, -lh / 2, lw, lh, radius);
    ctx.clip();
    ctx.drawImage(img, -lw / 2, -lh / 2, lw, lh);
    ctx.restore();

    // Optional decorative border frame
    if (layer.border) {
      ctx.strokeStyle = activePreset.isLight ? '#ffffff' : activePreset.accent;
      ctx.lineWidth = Math.max(4, Math.round(W * 0.006));
      drawRoundedRect(ctx, -lw / 2, -lh / 2, lw, lh, radius);
      ctx.stroke();
    }

    // Selection bounding box, corner resize handle, and rotation knob (HIDDEN during PNG export)
    if (showSelectionHandles && layer.id === selectedLayerId) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(-lw / 2 - 4, -lh / 2 - 4, lw + 8, lh + 8);
      ctx.setLineDash([]);

      // Rotation stem + knob at top center
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -lh / 2 - 4);
      ctx.lineTo(0, -lh / 2 - rotStem);
      ctx.stroke();

      const handleR = Math.max(13, Math.round(W * 0.015));
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -lh / 2 - rotStem, handleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Corner resize handle at bottom-right
      ctx.fillStyle = '#34d399';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(lw / 2 + 4, lh / 2 + 4, handleR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function PromoStudioTool({
  profile,
  isPro,
  draftRevision = 0,
  onRequireUpgrade,
}: PromoStudioToolProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const layerPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const hasMountedRef = useRef(false);
  const dragRef = useRef<DragInteractionState | null>(null);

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

  // Background image state
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(
    initialDraft?.photoDataUrl ?? null
  );
  const [photoName, setPhotoName] = useState<string | null>(initialDraft?.photoName ?? null);
  const [artworkBadge, setArtworkBadge] = useState<string | null>(null);
  const [loadedImg, setLoadedImg] = useState<HTMLImageElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Multi-image interactive layers
  const [layers, setLayers] = useState<PosterImageLayer[]>(() =>
    Array.isArray(initialDraft?.layers) ? initialDraft.layers : []
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(() =>
    Array.isArray(initialDraft?.layers) && initialDraft.layers.length > 0
      ? initialDraft.layers[initialDraft.layers.length - 1].id
      : null
  );
  const [layerImages, setLayerImages] = useState<Record<string, HTMLImageElement>>({});
  const [hoverCursor, setHoverCursor] = useState<string>('default');

  // Custom color pickers & extracted photo swatches
  const initialBasePreset =
    BACKGROUND_PRESETS.find((p) => p.id === (initialDraft?.presetId || BACKGROUND_PRESETS[0].id)) ??
    BACKGROUND_PRESETS[0];

  const [customColors, setCustomColors] = useState<FlyerCustomColors>(() => ({
    enabled: Boolean(initialDraft?.customColors?.enabled),
    backgroundColor: normalizeHex(
      initialDraft?.customColors?.backgroundColor || initialBasePreset.paper,
      initialBasePreset.paper
    ),
    accentColor: normalizeHex(
      initialDraft?.customColors?.accentColor || initialBasePreset.accent,
      initialBasePreset.accent
    ),
    textColor: normalizeHex(
      initialDraft?.customColors?.textColor || initialBasePreset.text,
      initialBasePreset.text
    ),
  }));
  const [extractedSwatches, setExtractedSwatches] = useState<string[]>(() =>
    Array.isArray(initialDraft?.extractedSwatches) ? initialDraft.extractedSwatches : []
  );
  const [swatchTarget, setSwatchTarget] = useState<SwatchApplyTarget>('accent');
  const [colorMatchMessage, setColorMatchMessage] = useState<string | null>(null);

  // Copy fields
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

  const basePreset =
    BACKGROUND_PRESETS.find((p) => p.id === presetId) ?? BACKGROUND_PRESETS[0];
  const activePreset = useMemo(
    () => buildResolvedPreset(basePreset, customColors),
    [basePreset, customColors]
  );

  const selectedLayer = useMemo(
    () => layers.find((l) => l.id === selectedLayerId) ?? null,
    [layers, selectedLayerId]
  );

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPro]);

  // Load Image object whenever background photoDataUrl changes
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

  // Load HTMLImageElement objects for all placed floating layers
  useEffect(() => {
    let cancelled = false;
    const missing = layers.filter((l) => !layerImages[l.id] || layerImages[l.id].src !== l.dataUrl);
    if (missing.length === 0) return;

    missing.forEach((layer) => {
      const img = new Image();
      img.onload = () => {
        if (!cancelled) {
          setLayerImages((prev) => ({ ...prev, [layer.id]: img }));
        }
      };
      img.src = layer.dataUrl;
    });
    return () => {
      cancelled = true;
    };
  }, [layers, layerImages]);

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
      const restoredLayers = Array.isArray(restored.layers) ? restored.layers : [];
      setLayers(restoredLayers);
      setSelectedLayerId(
        restoredLayers.length > 0 ? restoredLayers[restoredLayers.length - 1].id : null
      );
      if (restored.customColors) {
        setCustomColors(restored.customColors);
      }
      if (Array.isArray(restored.extractedSwatches)) {
        setExtractedSwatches(restored.extractedSwatches);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftRevision]);

  // Auto-save Promo Flyer draft on every change
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const safeBgUrl =
      photoDataUrl && photoDataUrl.length < 1_500_000 ? photoDataUrl : null;
    const safeLayers = layers.filter((l) => l.dataUrl && l.dataUrl.length < 1_200_000);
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
      photoDataUrl: safeBgUrl,
      photoName: safeBgUrl ? photoName : null,
      layers: safeLayers,
      customColors,
      extractedSwatches,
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
    layers,
    customColors,
    extractedSwatches,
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

  const applySwatchExtractionFromImage = useCallback(
    (img: HTMLImageElement, applyToPoster: boolean, label?: string) => {
      const extracted = extractColorsFromImage(img);
      setExtractedSwatches(extracted.swatches);
      if (applyToPoster) {
        setCustomColors({
          enabled: true,
          backgroundColor: extracted.backgroundColor,
          accentColor: extracted.accentColor,
          textColor: extracted.textColor,
        });
        setColorMatchMessage(
          `Matched palette from ${label || 'your picture'} (${extracted.backgroundColor} + ${extracted.accentColor})`
        );
      }
    },
    []
  );

  const handleSelectPresetChip = (preset: BackgroundPreset) => {
    setPresetId(preset.id);
    setColorMatchMessage(null);
    setCustomColors({
      enabled: false,
      backgroundColor: normalizeHex(preset.paper),
      accentColor: normalizeHex(preset.accent),
      textColor: normalizeHex(preset.text),
    });
  };

  const handleCustomColorChange = (
    field: 'backgroundColor' | 'accentColor' | 'textColor',
    value: string
  ) => {
    setColorMatchMessage(null);
    setCustomColors((prev) => ({
      ...prev,
      enabled: true,
      [field]: value,
    }));
  };

  const handleApplySwatchColor = (hex: string) => {
    const cleanHex = normalizeHex(hex);
    setColorMatchMessage(null);
    setCustomColors((prev) => {
      const next: FlyerCustomColors = {
        ...prev,
        enabled: true,
      };
      if (swatchTarget === 'background') {
        next.backgroundColor = cleanHex;
        next.textColor = getContrastTextColor(cleanHex);
      } else if (swatchTarget === 'accent') {
        next.accentColor = cleanHex;
      } else {
        next.textColor = cleanHex;
      }
      return next;
    });
  };

  const getActivePictureForMatching = useCallback((): {
    img: HTMLImageElement;
    label: string;
  } | null => {
    if (selectedLayer && layerImages[selectedLayer.id]) {
      return { img: layerImages[selectedLayer.id], label: selectedLayer.name };
    }
    for (let i = layers.length - 1; i >= 0; i--) {
      const candidate = layers[i];
      if (layerImages[candidate.id]) {
        return { img: layerImages[candidate.id], label: candidate.name };
      }
    }
    if (loadedImg) {
      return { img: loadedImg, label: photoName || 'Poster Background' };
    }
    return null;
  }, [selectedLayer, layerImages, layers, loadedImg, photoName]);

  const handleAutoMatchColors = () => {
    const target = getActivePictureForMatching();
    if (!target) {
      setPhotoError('Upload a photo or generate artwork first to match colors.');
      return;
    }
    setPhotoError(null);
    applySwatchExtractionFromImage(target.img, true, target.label);
  };

  // Keep extracted 4-color swatches fresh whenever user adds/selects a picture
  useEffect(() => {
    const target = getActivePictureForMatching();
    if (!target) return;
    const palette = extractColorsFromImage(target.img);
    setExtractedSwatches(palette.swatches);
  }, [selectedLayerId, loadedImg, layers.length, getActivePictureForMatching]);

  // Upload full poster background image
  const handleBackgroundPhotoSelect = async (file: File | null | undefined) => {
    if (!file) return;
    setPhotoError(null);
    const valid =
      /\.(jpe?g|png|webp)$/i.test(file.name) ||
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase());
    if (!valid) {
      setPhotoError('Please upload a .jpg, .png, or .webp image.');
      return;
    }
    try {
      const { dataUrl, img } = await normalizeUploadedImageFile(file);
      setLoadedImg(img);
      setPhotoDataUrl(dataUrl);
      setPhotoName(file.name);
      setArtworkBadge('Uploaded Background Photo');
      applySwatchExtractionFromImage(img, false, file.name);
    } catch {
      setPhotoError('Could not load that image file.');
    }
  };

  // Add one or more floating draggable/resizable picture/logo layers onto canvas
  const handleAddPictureLayers = async (files: FileList | null | undefined) => {
    if (!files || files.length === 0) return;
    setPhotoError(null);

    const newLayers: PosterImageLayer[] = [];
    const newImages: Record<string, HTMLImageElement> = {};
    let lastValidImg: HTMLImageElement | null = null;
    let lastName = '';

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const valid =
        /\.(jpe?g|png|webp)$/i.test(file.name) ||
        ['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase());
      if (!valid) {
        setPhotoError('Some files were skipped. Please use .jpg, .png, or .webp images.');
        continue;
      }
      try {
        const { dataUrl, aspectRatio, img } = await normalizeUploadedImageFile(file);
        const id = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${i}`;
        const offsetIdx = (layers.length + newLayers.length) % 5;
        const offsetShift = (offsetIdx - 2) * 0.045;
        newLayers.push({
          id,
          name: file.name,
          dataUrl,
          xRatio: Math.min(0.82, Math.max(0.18, 0.5 + offsetShift)),
          yRatio: Math.min(0.78, Math.max(0.22, 0.44 + offsetShift)),
          widthRatio: 0.36,
          aspectRatio,
          rotation: 0,
          rounded: true,
          shadow: true,
          border: false,
        });
        newImages[id] = img;
        lastValidImg = img;
        lastName = file.name;
      } catch {
        setPhotoError('One of the selected images could not be loaded.');
      }
    }

    if (newLayers.length > 0) {
      setLayerImages((prev) => ({ ...prev, ...newImages }));
      setLayers((prev) => [...prev, ...newLayers]);
      setSelectedLayerId(newLayers[newLayers.length - 1].id);
      if (lastValidImg) {
        applySwatchExtractionFromImage(lastValidImg, false, lastName);
      }
    }
  };

  const updateLayer = (layerId: string, patch: Partial<PosterImageLayer>) => {
    setLayers((prev) => prev.map((l) => (l.id === layerId ? { ...l, ...patch } : l)));
  };

  const handleSetLayerAsBackground = (layer: PosterImageLayer) => {
    const img = layerImages[layer.id];
    if (img) {
      setLoadedImg(img);
      applySwatchExtractionFromImage(img, false, layer.name);
    }
    setPhotoDataUrl(layer.dataUrl);
    setPhotoName(layer.name);
    setArtworkBadge('Uploaded Background Photo');
    // Remove promoted layer so it isn't duplicated floating on top
    setLayers((prev) => prev.filter((l) => l.id !== layer.id));
    setSelectedLayerId(null);
  };

  const handleBringForward = (layerId: string) => {
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === layerId);
      if (idx === -1 || idx >= prev.length - 1) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(idx + 1, 0, item);
      return copy;
    });
  };

  const handleSendBackward = (layerId: string) => {
    setLayers((prev) => {
      const idx = prev.findIndex((l) => l.id === layerId);
      if (idx <= 0) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(idx - 1, 0, item);
      return copy;
    });
  };

  const handleRemoveLayer = (layerId: string) => {
    setLayers((prev) => {
      const next = prev.filter((l) => l.id !== layerId);
      if (selectedLayerId === layerId) {
        setSelectedLayerId(next.length > 0 ? next[next.length - 1].id : null);
      }
      return next;
    });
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
    const nextPreset = BACKGROUND_PRESETS[(presetIdx + 1) % BACKGROUND_PRESETS.length];
    const nextSeed = artworkSeed + 37;

    setTemplate(nextLayout);
    handleSelectPresetChip(nextPreset);
    setArtworkSeed(nextSeed);

    if (artworkBadge !== 'Uploaded Background Photo') {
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

    const targetLayout =
      template === chooseLayoutForTone(profile.brandTone)
        ? LAYOUT_OPTIONS[
            (LAYOUT_OPTIONS.findIndex((o) => o.id === template) + 1) % LAYOUT_OPTIONS.length
          ].id
        : chooseLayoutForTone(profile.brandTone);
    const palettePool = BACKGROUND_PRESETS.filter((p) => p.id !== presetId);
    const pickedPreset = palettePool[nextSeed % palettePool.length] ?? BACKGROUND_PRESETS[0];

    setTemplate(targetLayout);
    handleSelectPresetChip(pickedPreset);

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

  // =========================================================================
  // CANVAS POINTER INTERACTION (Desktop Mouse + Mobile Touch Drag/Resize/Rotate)
  // =========================================================================
  const getCanvasPointFromClient = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      px: ((clientX - rect.left) / rect.width) * canvas.width,
      py: ((clientY - rect.top) / rect.height) * canvas.height,
      W: canvas.width,
      H: canvas.height,
    };
  };

  const hitTestLayerInteraction = (
    px: number,
    py: number,
    W: number,
    H: number
  ): { layer: PosterImageLayer; mode: 'move' | 'resize' | 'rotate' } | null => {
    const handleHitRadius = Math.max(26, Math.round(W * 0.032));

    // Check currently selected layer handles first
    if (selectedLayer) {
      const { cx, cy, lw, lh, rad, rotStem } = getLayerGeometry(selectedLayer, W, H);
      const resizeHandle = localToCanvasPoint(cx, cy, rad, lw / 2 + 4, lh / 2 + 4);
      if (Math.hypot(px - resizeHandle.x, py - resizeHandle.y) <= handleHitRadius) {
        return { layer: selectedLayer, mode: 'resize' };
      }

      const rotateHandle = localToCanvasPoint(cx, cy, rad, 0, -lh / 2 - rotStem);
      if (Math.hypot(px - rotateHandle.x, py - rotateHandle.y) <= handleHitRadius) {
        return { layer: selectedLayer, mode: 'rotate' };
      }
    }

    // Check layer body hit-boxes top-to-bottom
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i];
      const { cx, cy, lw, lh, rad } = getLayerGeometry(layer, W, H);
      const { lx, ly } = canvasToLocalPoint(cx, cy, rad, px, py);
      if (Math.abs(lx) <= lw / 2 + 6 && Math.abs(ly) <= lh / 2 + 6) {
        return { layer, mode: 'move' };
      }
    }

    return null;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (layers.length === 0) return;
    const pt = getCanvasPointFromClient(e.clientX, e.clientY);
    if (!pt) return;

    const hit = hitTestLayerInteraction(pt.px, pt.py, pt.W, pt.H);
    if (!hit) {
      setSelectedLayerId(null);
      return;
    }

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedLayerId(hit.layer.id);

    const { cx, cy } = getLayerGeometry(hit.layer, pt.W, pt.H);
    dragRef.current = {
      layerId: hit.layer.id,
      mode: hit.mode,
      startPointerX: pt.px,
      startPointerY: pt.py,
      startXRatio: hit.layer.xRatio,
      startYRatio: hit.layer.yRatio,
      startWidthRatio: hit.layer.widthRatio,
      startRotation: hit.layer.rotation || 0,
      centerX: cx,
      centerY: cy,
      startDist: Math.max(20, Math.hypot(pt.px - cx, pt.py - cy)),
      startAngle: Math.atan2(pt.py - cy, pt.px - cx),
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPointFromClient(e.clientX, e.clientY);
    if (!pt) return;

    const drag = dragRef.current;
    if (!drag) {
      if (layers.length === 0) {
        if (hoverCursor !== 'default') setHoverCursor('default');
        return;
      }
      const hit = hitTestLayerInteraction(pt.px, pt.py, pt.W, pt.H);
      const nextCursor = !hit
        ? 'default'
        : hit.mode === 'resize'
        ? 'nwse-resize'
        : hit.mode === 'rotate'
        ? 'grab'
        : 'move';
      if (nextCursor !== hoverCursor) setHoverCursor(nextCursor);
      return;
    }

    e.preventDefault();
    if (drag.mode === 'move') {
      const dxRatio = (pt.px - drag.startPointerX) / pt.W;
      const dyRatio = (pt.py - drag.startPointerY) / pt.H;
      updateLayer(drag.layerId, {
        xRatio: Math.min(0.96, Math.max(0.04, drag.startXRatio + dxRatio)),
        yRatio: Math.min(0.96, Math.max(0.04, drag.startYRatio + dyRatio)),
      });
    } else if (drag.mode === 'resize') {
      const curDist = Math.max(12, Math.hypot(pt.px - drag.centerX, pt.py - drag.centerY));
      const scaleFactor = curDist / drag.startDist;
      updateLayer(drag.layerId, {
        widthRatio: Math.min(0.95, Math.max(0.1, drag.startWidthRatio * scaleFactor)),
      });
    } else if (drag.mode === 'rotate') {
      const curAngle = Math.atan2(pt.py - drag.centerY, pt.px - drag.centerX);
      let deg = drag.startRotation + ((curAngle - drag.startAngle) * 180) / Math.PI;
      while (deg > 180) deg -= 360;
      while (deg < -180) deg += 360;
      if (Math.abs(deg) <= 3) deg = 0; // gentle snap to 0° upright
      updateLayer(drag.layerId, { rotation: Math.round(deg) });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // Live Preview Canvas Render
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const spec = FORMATS[format];
    canvas.width = spec.width;
    canvas.height = spec.height;

    renderPosterCanvas({
      ctx,
      W: spec.width,
      H: spec.height,
      isTall: format !== 'post',
      template,
      activePreset,
      loadedBgImg: loadedImg,
      artworkSeed,
      profile,
      badgeText,
      headline,
      subheadline,
      bulletsText,
      ctaText,
      footerContact,
      layers,
      layerImages,
      selectedLayerId,
      showSelectionHandles: true,
    });
  }, [
    format,
    template,
    activePreset,
    loadedImg,
    artworkSeed,
    profile,
    badgeText,
    headline,
    subheadline,
    bulletsText,
    ctaText,
    footerContact,
    layers,
    layerImages,
    selectedLayerId,
  ]);

  // Clean High-Res PNG Export (renders offscreen with showSelectionHandles = false)
  const handleDownloadPng = () => {
    if (!isPro) {
      onRequireUpgrade('Promo Flyer & Social Graphic Studio');
      return;
    }
    const spec = FORMATS[format];
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = spec.width;
    exportCanvas.height = spec.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) {
      setAiError('Unable to initialize high-resolution export canvas.');
      return;
    }

    renderPosterCanvas({
      ctx,
      W: spec.width,
      H: spec.height,
      isTall: format !== 'post',
      template,
      activePreset,
      loadedBgImg: loadedImg,
      artworkSeed,
      profile,
      badgeText,
      headline,
      subheadline,
      bulletsText,
      ctaText,
      footerContact,
      layers,
      layerImages,
      selectedLayerId: null,
      showSelectionHandles: false,
    });

    try {
      const dataUrl = exportCanvas.toDataURL('image/png');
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
        'Unable to export PNG on this device. Try removing one of the photos or using another browser.'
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
            Auto-design unique agency-grade posters with draggable multi-photo/logo layers, 1-click picture color matching, 4 designer layouts, and clean high-res PNG downloads tailored for{' '}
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
              Drag, resize &amp; layer logos or photos freely · Match colors from any picture · Clean{' '}
              <span className="font-medium text-emerald-700 dark:text-emerald-300">
                {String(profile?.businessName || '').trim() || 'Your Business'}
              </span>{' '}
              PNG export.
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
            {/* 1. Export Size & Format */}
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

            {/* 2. 4 Distinct Designer Architectures */}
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

            {/* 3. Photos, Logos, Cutouts & Background Art */}
            <div className="space-y-3">
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                3. Pictures, Logos &amp; Background Artwork
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => layerPhotoInputRef.current?.click()}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-left flex items-center gap-2 transition-all duration-200 ease-out cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-emerald-950 dark:text-emerald-100 truncate">
                      Add Photo / Logo
                    </div>
                    <div className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 truncate">
                      Drag &amp; layer anywhere
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => bgPhotoInputRef.current?.click()}
                  className="min-h-[46px] px-3 py-2.5 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl text-left flex items-center gap-2 hover:border-emerald-500/70 bg-slate-50/70 dark:bg-[#040b18]/60 transition-all duration-200 ease-out cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      Set Full Background
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      .jpg, .png, .webp
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={bgLoading || autoDesignLoading}
                  onClick={handleGenerateAiBackground}
                  className="min-h-[46px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100/80 dark:bg-slate-800/70 hover:border-emerald-500/50 text-left flex items-center gap-2 transition-all duration-200 ease-out cursor-pointer disabled:opacity-60"
                >
                  {bgLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <Wand2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {bgLoading ? 'Creating...' : 'AI Background'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Unique studio art
                    </div>
                  </div>
                </button>
              </div>

              <input
                ref={layerPhotoInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={(e) => {
                  void handleAddPictureLayers(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />

              <input
                ref={bgPhotoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={(e) => {
                  void handleBackgroundPhotoSelect(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />

              {/* Active Background Bar */}
              {photoName && loadedImg && (
                <div className="px-3 py-2 border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-[#040b18]/70 rounded-lg flex items-center justify-between gap-2">
                  <div className="min-w-0 text-xs text-slate-700 dark:text-slate-200 truncate">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {artworkBadge || 'Poster Background'}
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
                    }}
                    className="text-xs text-red-600 dark:text-red-300 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                </div>
              )}

              {/* Extracted 4-Color Swatch Palette & 1-Click Auto-Match Button */}
              {extractedSwatches.length > 0 && (
                <div className="p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/6 dark:bg-emerald-950/20 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleAutoMatchColors}
                      className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all cursor-pointer shadow-sm"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      ✨ Auto-Match Colors to Picture
                    </button>

                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-800/90 text-[11px]">
                      <span className="px-1.5 text-slate-600 dark:text-slate-400 font-medium">
                        Tap swatch sets:
                      </span>
                      {(['accent', 'background', 'text'] as SwatchApplyTarget[]).map((tgt) => (
                        <button
                          key={tgt}
                          type="button"
                          onClick={() => setSwatchTarget(tgt)}
                          className={`px-2 py-1 rounded-md font-semibold capitalize transition-colors cursor-pointer ${
                            swatchTarget === tgt
                              ? 'bg-white dark:bg-slate-950 text-emerald-700 dark:text-emerald-300 shadow-xs'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {tgt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {extractedSwatches.map((hex, idx) => (
                      <button
                        key={`${hex}-${idx}`}
                        type="button"
                        onClick={() => handleApplySwatchColor(hex)}
                        title={`Apply ${hex} as ${swatchTarget}`}
                        className="min-h-[42px] px-2 py-1.5 rounded-lg border border-slate-300/80 dark:border-slate-700/80 bg-white/80 dark:bg-[#040b18]/80 hover:border-emerald-500 flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-black/15 dark:border-white/25 shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="text-[10px] font-mono font-semibold text-slate-700 dark:text-slate-200 truncate">
                          {hex}
                        </span>
                      </button>
                    ))}
                  </div>

                  {colorMatchMessage && (
                    <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                      {colorMatchMessage}
                    </p>
                  )}
                </div>
              )}

              {photoError && (
                <p className="text-xs text-red-600 dark:text-red-400">{photoError}</p>
              )}
            </div>

            {/* 4. Color & Ink Palette + Full Custom Color Pickers */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Palette className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  4. Color &amp; Ink Palette
                </span>
                {customColors.enabled && (
                  <button
                    type="button"
                    onClick={() => handleSelectPresetChip(basePreset)}
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Reset to Preset ({basePreset.name})
                  </button>
                )}
              </div>

              {/* Preset Swatch Chips */}
              <div className="flex flex-wrap gap-1.5">
                {BACKGROUND_PRESETS.map((p) => {
                  const isActive = !customColors.enabled && presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPresetChip(p)}
                      className={`min-h-[38px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-all duration-200 ease-out cursor-pointer ${
                        isActive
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
                  );
                })}
              </div>

              {/* Native HTML5 Color Pickers + Hex Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                {(
                  [
                    {
                      key: 'backgroundColor',
                      label: 'Background',
                      value: activePreset.paper,
                    },
                    {
                      key: 'accentColor',
                      label: 'Primary Accent',
                      value: activePreset.accent,
                    },
                    {
                      key: 'textColor',
                      label: 'Text Color',
                      value: activePreset.text,
                    },
                  ] as const
                ).map((item) => {
                  const safePickerHex = normalizeHex(item.value, '#000000');
                  return (
                    <div
                      key={item.key}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#040b18]/60 space-y-1.5"
                    >
                      <label
                        htmlFor={`picker-${item.key}`}
                        className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {item.label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id={`picker-${item.key}`}
                          type="color"
                          value={safePickerHex}
                          onChange={(e) => handleCustomColorChange(item.key, e.target.value)}
                          className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent cursor-pointer shrink-0 p-0.5"
                        />
                        <input
                          type="text"
                          aria-label={`${item.label} hex color`}
                          value={customColors.enabled ? customColors[item.key] : safePickerHex}
                          onChange={(e) => handleCustomColorChange(item.key, e.target.value)}
                          maxLength={7}
                          className="w-full min-w-0 px-2 py-1.5 text-xs font-mono uppercase text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18] border border-slate-200 dark:border-slate-700 rounded-md"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 5. Editable Copy Fields + AI Copy Action */}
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

          {/* Right Column: Interactive Live Poster Canvas + Picture Layer Controls */}
          <div className="xl:col-span-6 space-y-4">
            <div className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-xl bg-slate-100/80 dark:bg-[#040b18]/60 border border-slate-200 dark:border-slate-800">
              <div className="w-full flex items-center justify-between gap-2 mb-3 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  {layers.length > 0
                    ? 'Tip: Drag any placed picture to move, corner dot to resize, top dot to rotate'
                    : 'Click "Add Photo / Logo" to place draggable pictures on top of your poster'}
                </span>
                {selectedLayerId && (
                  <button
                    type="button"
                    onClick={() => setSelectedLayerId(null)}
                    className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline shrink-0 cursor-pointer"
                  >
                    Hide Handles
                  </button>
                )}
              </div>

              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                style={{ cursor: hoverCursor }}
                className={`w-full h-auto rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700/70 touch-none select-none ${FORMATS[format].aspectClass}`}
              />

              <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums text-center">
                {LAYOUT_OPTIONS.find((o) => o.id === template)?.title} · {FORMATS[format].width} ×{' '}
                {FORMATS[format].height}px Clean PNG
              </p>
            </div>

            {/* Interactive Picture Layers Panel */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#040b18]/60 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Placed Picture &amp; Logo Layers ({layers.length})
                </span>
                <button
                  type="button"
                  onClick={() => layerPhotoInputRef.current?.click()}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 rounded-lg cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  Add Picture
                </button>
              </div>

              {layers.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No floating pictures added yet. Upload a product shot, logo, or before/after photo to move, resize, rotate, and layer it freely anywhere on your poster.
                </p>
              ) : (
                <>
                  {/* Selectable Layer Chips */}
                  <div className="flex flex-wrap gap-2">
                    {layers.map((layer, index) => {
                      const active = layer.id === selectedLayerId;
                      return (
                        <button
                          key={layer.id}
                          type="button"
                          onClick={() => setSelectedLayerId(layer.id)}
                          className={`min-h-[38px] inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer max-w-[200px] ${
                            active
                              ? 'border-emerald-500 bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 ring-2 ring-emerald-500/20'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          <img
                            src={layer.dataUrl}
                            alt={layer.name}
                            className="w-6 h-6 rounded object-cover shrink-0 border border-slate-300 dark:border-slate-700"
                          />
                          <span className="truncate">
                            #{index + 1} {layer.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Picture Sliders, Frame Toggles & Layer Actions */}
                  {selectedLayer && (
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            <span>Size</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(selectedLayer.widthRatio * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={95}
                            value={Math.round(selectedLayer.widthRatio * 100)}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, {
                                widthRatio: Number(e.target.value) / 100,
                              })
                            }
                            className="w-full accent-emerald-500 cursor-pointer"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            <span>Rotation</span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono tabular-nums">
                                {Math.round(selectedLayer.rotation)}°
                              </span>
                              {selectedLayer.rotation !== 0 && (
                                <button
                                  type="button"
                                  onClick={() => updateLayer(selectedLayer.id, { rotation: 0 })}
                                  className="text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  0°
                                </button>
                              )}
                            </div>
                          </div>
                          <input
                            type="range"
                            min={-180}
                            max={180}
                            value={Math.round(selectedLayer.rotation)}
                            onChange={(e) =>
                              updateLayer(selectedLayer.id, {
                                rotation: Number(e.target.value),
                              })
                            }
                            className="w-full accent-emerald-500 cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* Rounded Corners, Drop Shadow & Border Frame Toggles */}
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            { key: 'rounded', label: 'Rounded Corners' },
                            { key: 'shadow', label: 'Drop Shadow' },
                            { key: 'border', label: 'Border Frame' },
                          ] as const
                        ).map((toggle) => {
                          const on = selectedLayer[toggle.key];
                          return (
                            <button
                              key={toggle.key}
                              type="button"
                              onClick={() =>
                                updateLayer(selectedLayer.id, { [toggle.key]: !on })
                              }
                              className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                                on
                                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {on && <Check className="w-3 h-3" />}
                              <span>{toggle.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Layer Z-Order, Background Promotion & Remove Buttons */}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleSetLayerAsBackground(selectedLayer)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 hover:border-emerald-500 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
                        >
                          <Maximize2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Set as Full Background
                        </button>

                        <button
                          type="button"
                          disabled={
                            layers.findIndex((l) => l.id === selectedLayer.id) >= layers.length - 1
                          }
                          onClick={() => handleBringForward(selectedLayer.id)}
                          className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                          Bring Forward
                        </button>

                        <button
                          type="button"
                          disabled={layers.findIndex((l) => l.id === selectedLayer.id) <= 0}
                          onClick={() => handleSendBackward(selectedLayer.id)}
                          className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer disabled:opacity-40"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                          Send Backward
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveLayer(selectedLayer.id)}
                          className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 rounded-lg cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove Image
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
