export interface ExtractedImagePalette {
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  swatches: string[];
}

interface RgbBucket {
  rSum: number;
  gSum: number;
  bSum: number;
  count: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

export function normalizeHex(hex: string, fallback = '#34D399'): string {
  const rgb = hexToRgb(hex);
  return rgb ? rgbToHex(rgb.r, rgb.g, rgb.b) : fallback;
}

export function getRelativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function isLightHex(hex: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  return getRelativeLuminance(rgb.r, rgb.g, rgb.b) >= 0.42;
}

export function getContrastTextColor(bgHex: string): string {
  return isLightHex(bgHex) ? '#0F172A' : '#F8FAFC';
}

export function getMutedContrastColor(bgHex: string, textHex: string): string {
  const rgb = hexToRgb(textHex);
  if (!rgb) return isLightHex(bgHex) ? '#475569' : '#CBD5E1';
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.78)`;
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return `rgba(15, 23, 42, ${alpha})`;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

export function shiftHexBrightness(hex: string, amount: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return rgbToHex(rgb.r + amount, rgb.g + amount, rgb.b + amount);
}

function getSaturationAndValue(r: number, g: number, b: number): { s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const s = max === 0 ? 0 : d / max;
  return { s, v: max };
}

function colorDistance(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number }
): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Samples pixels from an HTMLImageElement on a hidden 64x64 canvas to extract:
 * - Dominant background tone
 * - Vibrant contrasting accent color
 * - High-contrast readable text color (crisp white or deep slate)
 * - 4-color swatch palette
 */
export function extractColorsFromImage(img: HTMLImageElement): ExtractedImagePalette {
  const fallback: ExtractedImagePalette = {
    backgroundColor: '#060D1B',
    accentColor: '#34D399',
    textColor: '#F8FAFC',
    swatches: ['#060D1B', '#0F2847', '#34D399', '#F8FAFC'],
  };

  if (!img || !img.width || !img.height || typeof document === 'undefined') {
    return fallback;
  }

  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return fallback;

  try {
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = new Map<number, RgbBucket>();
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 140) continue; // skip transparent background pixels
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // 4-bit per channel quantization (4096 buckets -> clean fast clustering)
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const existing = buckets.get(key);
      if (existing) {
        existing.rSum += r;
        existing.gSum += g;
        existing.bSum += b;
        existing.count += 1;
      } else {
        buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
      }
    }

    const clusters = Array.from(buckets.values())
      .map((bkt) => {
        const r = bkt.rSum / bkt.count;
        const g = bkt.gSum / bkt.count;
        const b = bkt.bSum / bkt.count;
        const { s, v } = getSaturationAndValue(r, g, b);
        const lum = getRelativeLuminance(r, g, b);
        return { r, g, b, count: bkt.count, s, v, lum };
      })
      .sort((a, b) => b.count - a.count);

    if (clusters.length === 0) return fallback;

    // Pick 4 visually distinct swatches by minimum Euclidean color distance
    const distinct: typeof clusters = [];
    for (const minDist of [58, 36, 18, 0]) {
      for (const c of clusters) {
        if (distinct.length >= 4) break;
        if (distinct.every((d) => colorDistance(d, c) >= minDist)) {
          distinct.push(c);
        }
      }
      if (distinct.length >= 4) break;
    }

    const dominant = distinct[0] ?? clusters[0];
    const backgroundColor = rgbToHex(dominant.r, dominant.g, dominant.b);
    const textColor = getContrastTextColor(backgroundColor);

    // Choose vibrant accent from clusters that stands out clearly from dominant background
    let bestAccent = distinct[1] ?? dominant;
    let bestScore = -1;
    for (const c of clusters.slice(0, 48)) {
      const distFromBg = colorDistance(c, dominant);
      const lumDiff = Math.abs(c.lum - dominant.lum);
      const vibrancy = c.s * (0.45 + c.v * 0.55);
      const countWeight = Math.min(1, Math.sqrt(c.count / Math.max(1, dominant.count)));
      const score = vibrancy * 2.4 + (distFromBg / 441) * 1.4 + lumDiff * 1.2 + countWeight * 0.35;
      if (distFromBg > 42 && score > bestScore) {
        bestScore = score;
        bestAccent = c;
      }
    }

    let accentHex = rgbToHex(bestAccent.r, bestAccent.g, bestAccent.b);
    // Ensure accent has noticeable vibrancy & contrast if photo was completely monochrome
    if (bestAccent.s < 0.14 && colorDistance(bestAccent, dominant) < 50) {
      accentHex = isLightHex(backgroundColor) ? '#059669' : '#34D399';
    }

    const swatches = distinct.map((c) => rgbToHex(c.r, c.g, c.b));
    if (!swatches.includes(accentHex)) {
      if (swatches.length >= 4) swatches[3] = accentHex;
      else swatches.push(accentHex);
    }
    while (swatches.length < 4) {
      swatches.push(swatches.length === 3 ? textColor : accentHex);
    }

    return {
      backgroundColor,
      accentColor: accentHex,
      textColor,
      swatches: swatches.slice(0, 4),
    };
  } catch {
    return fallback;
  }
}
