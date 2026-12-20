import { GoogleGenAI } from '@google/genai';
import type { BusinessProfile, RefineMode } from '../types';
import { buildRefinePrompt, buildToolPrompt, type ApiToolKey } from './prompts';

export type ApiToolName = ApiToolKey;

const GEMINI_MODEL = 'gemini-3.5-flash-lite';

const ALLOWED_VIDEO_MIMES: ReadonlySet<string> = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

type InteractionInput =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'video'; mime_type: string; data: string }
    >;

function getClientApiKey(): string {
  const viteEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
      : undefined;
  const globalProcess = (
    globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }
  ).process;

  const key = viteEnv?.VITE_GEMINI_API_KEY || globalProcess?.env?.GEMINI_API_KEY || '';
  return String(key || '').trim();
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getClientApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing Gemini API key. Add VITE_GEMINI_API_KEY to your Vercel / environment variables and redeploy.'
    );
  }
  return new GoogleGenAI({ apiKey });
}

function sanitizeProfile(profile?: Partial<BusinessProfile> | null): BusinessProfile {
  const validTones = new Set(['Friendly', 'Bold & Friendly', 'Bold', 'Professional', 'Witty']);
  const rawTone = String(profile?.brandTone || 'Friendly').trim();
  const brandTone = (validTones.has(rawTone) ? rawTone : 'Friendly') as BusinessProfile['brandTone'];

  return {
    businessName: String(profile?.businessName || '').trim() || 'our local business',
    industry: String(profile?.industry || '').trim() || 'Local Business',
    location: String(profile?.location || '').trim() || 'Local Service Area',
    servicesAndPricing:
      String(profile?.servicesAndPricing || '').trim() || 'Core local services',
    brandTone,
  };
}

function sanitizePayload(payload?: Record<string, unknown> | null): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  if (!payload || typeof payload !== 'object') return clean;
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      clean[key] = value.replace(
        /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
        ''
      );
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

function extractGeminiResponseText(response: unknown): string {
  const res = response as {
    output_text?: unknown;
    text?: unknown;
    candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
    steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: unknown }> }>;
  } | null;

  let rawText: unknown = '';
  if (typeof res?.output_text === 'function') {
    rawText = (res.output_text as () => unknown)();
  } else if (res?.output_text !== undefined && res?.output_text !== null) {
    rawText = res.output_text;
  } else if (typeof res?.text === 'function') {
    rawText = (res.text as () => unknown)();
  } else {
    rawText =
      res?.text ??
      res?.candidates?.[0]?.content?.parts?.[0]?.text ??
      res?.steps
        ?.filter((step) => step.type === 'model_output')
        .flatMap((step) => step.content ?? [])
        .filter((block) => block.type === 'text')
        .map((block) => String(block.text ?? ''))
        .join('') ??
      '';
  }

  return String(rawText || '').trim();
}

function parsePlainTextPromoResponse(rawText: unknown, businessName: string) {
  const clean = String(rawText || '').trim();
  const extractTag = (tag: string): string => {
    const bracketRe = new RegExp(
      `\\[${tag}\\]\\s*([\\s\\S]*?)(?=\\n\\s*\\[(?:HEADLINE|BODY|CTA|VIP_SUBJECT|VIP_MESSAGE|WINDOW_SIGN)\\]|$)`,
      'i'
    );
    const match = clean.match(bracketRe);
    if (String(match?.[1] || '').trim()) {
      return String(match?.[1] || '').trim();
    }
    const labelRe = new RegExp(
      `^${tag}\\s*:\\s*([\\s\\S]*?)(?=\\n(?:HEADLINE|BODY|CTA|VIP_SUBJECT|VIP_MESSAGE|WINDOW_SIGN)\\s*:|$)`,
      'im'
    );
    const labelMatch = clean.match(labelRe);
    return String(labelMatch?.[1] || '').trim();
  };

  const blocks = clean
    .split(/\n{2,}/)
    .map((b) => String(b || '').trim())
    .filter(Boolean);

  const safeBiz = String(businessName || '').trim() || 'our local business';
  const headline = extractTag('HEADLINE') || blocks[0] || `Special Offer from ${safeBiz}`;
  const body = extractTag('BODY') || blocks.slice(1).join('\n\n') || clean;
  const cta = extractTag('CTA') || 'Tap or Scan to Claim Your Offer Today';
  const subject = extractTag('VIP_SUBJECT') || `VIP Offer from ${safeBiz}`;
  const message = extractTag('VIP_MESSAGE') || body;
  const windowSignHook =
    extractTag('WINDOW_SIGN') || headline.split(/\s+/).slice(0, 6).join(' ');

  return {
    socialAd: { headline, body, cta },
    vipBlast: { subject, message },
    windowSignHook,
  };
}

function parseGeminiJson(rawText: unknown): unknown {
  const trimmed = String(rawText || '').trim();
  const fencedMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fencedMatch ? String(fencedMatch[1] || '').trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const objectMatch = candidate.match(/(\{[\s\S]*\}|\[[\s\S]*\])/);
    if (objectMatch) {
      return JSON.parse(objectMatch[1]);
    }
    throw new Error('Gemini returned malformed JSON. Please try again.');
  }
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: {
    input: InteractionInput;
    systemInstruction: string;
    schema?: Record<string, unknown>;
    plainText?: boolean;
  }
): Promise<string> {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: GEMINI_MODEL,
        input: params.input,
        system_instruction: params.systemInstruction,
        store: false,
        ...(params.plainText || !params.schema
          ? {}
          : {
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: params.schema,
              },
            }),
      });

      const text = extractGeminiResponseText(interaction);
      if (!text) {
        throw new Error('Empty response returned from Gemini.');
      }
      return text;
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('429') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET');

      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }

      const delayMs = 600 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}

function formatGeminiClientError(err: unknown): Error {
  if (err instanceof Error) {
    const msg = String(err.message || '').trim();
    if (
      msg.includes('PERMISSION_DENIED') ||
      msg.includes('API_KEY_INVALID') ||
      msg.includes('API key not valid')
    ) {
      return new Error(
        `Gemini API key was rejected (${msg}). Please verify VITE_GEMINI_API_KEY.`
      );
    }
    if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
      return new Error(`Gemini AI rate limit or quota reached (${msg}). Please wait and try again.`);
    }
    return err;
  }
  return new Error(String(err || 'Unable to generate content. Please try again.'));
}

export async function generateToolOutput<T>(
  tool: ApiToolName,
  profile: BusinessProfile,
  payload: Record<string, unknown>
): Promise<T> {
  try {
    const safeProfile = sanitizeProfile(profile);
    const safePayload = sanitizePayload(payload);
    const ai = getGeminiClient();
    const promptConfig = buildToolPrompt(tool, safeProfile, safePayload);

    let input: InteractionInput = promptConfig.userPrompt;

    if (tool === 'social_video' && safePayload.videoData && safePayload.videoMimeType) {
      const videoData = String(safePayload.videoData);
      const videoMimeType = String(safePayload.videoMimeType).toLowerCase();

      if (!ALLOWED_VIDEO_MIMES.has(videoMimeType)) {
        throw new Error('Unsupported video format. Please upload an .mp4, .mov, or .webm clip.');
      }

      const approxBytes = Math.ceil((videoData.length * 3) / 4);
      if (approxBytes > 15 * 1024 * 1024 + 1024) {
        throw new Error(
          'Video clip exceeds the 15MB limit. Please trim or compress the clip and try again.'
        );
      }

      input = [
        {
          type: 'video',
          mime_type: videoMimeType,
          data: videoData,
        },
        {
          type: 'text',
          text: promptConfig.userPrompt,
        },
      ];
    }

    const isPlainPromo = tool === 'ads';
    const rawOutput = await callGeminiWithRetry(ai, {
      input,
      systemInstruction: promptConfig.systemInstruction,
      schema: isPlainPromo ? undefined : promptConfig.schema,
      plainText: isPlainPromo,
    });

    const parsed = isPlainPromo
      ? parsePlainTextPromoResponse(rawOutput, safeProfile.businessName)
      : parseGeminiJson(rawOutput);

    return parsed as T;
  } catch (err: unknown) {
    throw formatGeminiClientError(err);
  }
}

export async function refineToolOutput<T>(
  tool: ApiToolName,
  profile: BusinessProfile,
  currentResult: T,
  refineMode: RefineMode
): Promise<T> {
  try {
    const safeProfile = sanitizeProfile(profile);
    const ai = getGeminiClient();
    const promptConfig = buildRefinePrompt(tool, safeProfile, currentResult, refineMode);

    const rawOutput = await callGeminiWithRetry(ai, {
      input: promptConfig.userPrompt,
      systemInstruction: promptConfig.systemInstruction,
      schema: promptConfig.schema,
    });

    return parseGeminiJson(rawOutput) as T;
  } catch (err: unknown) {
    throw formatGeminiClientError(err);
  }
}

export interface GeneratedPosterArtwork {
  dataUrl: string;
  source: 'gemini' | 'procedural';
  promptUsed: string;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildProceduralPosterSvgDataUrl(
  profile: BusinessProfile,
  aspectRatio: '1:1' | '9:16' | '3:4',
  seedValue: number
): string {
  const w = 1080;
  const h = aspectRatio === '9:16' ? 1920 : aspectRatio === '3:4' ? 1440 : 1080;
  const seed = hashSeed(`${profile.businessName}|${profile.industry}|${profile.brandTone}|${seedValue}`);

  const rand = (offset: number) => {
    const x = Math.sin(seed + offset * 97.13) * 10000;
    return x - Math.floor(x);
  };

  const palettes: Record<string, Array<[string, string, string, string]>> = {
    Luxury: [
      ['#0b0a09', '#241b13', '#e5b869', '#a16207'],
      ['#0c1218', '#1b2b34', '#34d399', '#d4af37'],
      ['#1a1016', '#3a1d2a', '#f4a261', '#e9c46a'],
    ],
    Bold: [
      ['#060913', '#162447', '#ff4d4d', '#f59e0b'],
      ['#090d16', '#1e1b4b', '#22d3ee', '#a855f7'],
      ['#0d1b1e', '#134e4a', '#34d399', '#facc15'],
    ],
    Professional: [
      ['#040b18', '#0f274a', '#34d399', '#38bdf8'],
      ['#0f172a', '#1e293b', '#10b981', '#60a5fa'],
      ['#0c1424', '#1d3557', '#e07a5f', '#f4f1de'],
    ],
    Friendly: [
      ['#071a18', '#134e4a', '#34d399', '#fbbf24'],
      ['#141229', '#2e2659', '#fb7185', '#38bdf8'],
      ['#171c26', '#263859', '#4ade80', '#2dd4bf'],
    ],
  };

  const toneGroup = palettes[profile.brandTone] ?? palettes.Friendly;
  const [c1, c2, c3, c4] = toneGroup[seed % toneGroup.length];

  const cx1 = Math.round(w * (0.2 + rand(1) * 0.6));
  const cy1 = Math.round(h * (0.15 + rand(2) * 0.35));
  const cx2 = Math.round(w * (0.15 + rand(3) * 0.7));
  const cy2 = Math.round(h * (0.55 + rand(4) * 0.35));
  const angle = Math.round(rand(5) * 180);

  const ribbons = Array.from({ length: 5 }, (_, idx) => {
    const y0 = Math.round(h * (0.15 + idx * 0.16 + (rand(idx + 10) - 0.5) * 0.08));
    const ctrlY1 = y0 + Math.round((rand(idx + 20) - 0.5) * 320);
    const ctrlY2 = y0 + Math.round((rand(idx + 30) - 0.5) * 320);
    const yEnd = y0 + Math.round((rand(idx + 40) - 0.5) * 260);
    const opacity = (0.12 + rand(idx + 50) * 0.22).toFixed(2);
    const strokeW = Math.round(18 + rand(idx + 60) * 72);
    return `<path d="M -80 ${y0} C ${Math.round(w * 0.33)} ${ctrlY1}, ${Math.round(w * 0.66)} ${ctrlY2}, ${w + 80} ${yEnd}" fill="none" stroke="${idx % 2 === 0 ? c3 : c4}" stroke-opacity="${opacity}" stroke-width="${strokeW}" stroke-linecap="round" />`;
  }).join('');

  const orbs = Array.from({ length: 6 }, (_, idx) => {
    const ox = Math.round(rand(idx + 70) * w);
    const oy = Math.round(rand(idx + 80) * h);
    const or = Math.round(90 + rand(idx + 90) * 240);
    const fill = idx % 2 === 0 ? c3 : c4;
    const op = (0.08 + rand(idx + 100) * 0.16).toFixed(2);
    return `<circle cx="${ox}" cy="${oy}" r="${or}" fill="${fill}" fill-opacity="${op}" />`;
  }).join('');

  const rings = Array.from({ length: 4 }, (_, idx) => {
    const rx = Math.round(w * (0.25 + rand(idx + 110) * 0.5));
    const ry = Math.round(h * (0.25 + rand(idx + 120) * 0.5));
    const rr = Math.round(120 + idx * 95);
    return `<circle cx="${rx}" cy="${ry}" r="${rr}" fill="none" stroke="${c3}" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="${8 + idx * 6} ${12 + idx * 4}" />`;
  }).join('');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%" gradientTransform="rotate(${angle} .5 .5)">
        <stop offset="0%" stop-color="${c1}" />
        <stop offset="52%" stop-color="${c2}" />
        <stop offset="100%" stop-color="${c1}" />
      </linearGradient>
      <radialGradient id="spot1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c3}" stop-opacity="0.55" />
        <stop offset="100%" stop-color="${c3}" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="spot2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c4}" stop-opacity="0.48" />
        <stop offset="100%" stop-color="${c4}" stop-opacity="0" />
      </radialGradient>
      <filter id="blur" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="46" />
      </filter>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#bg)" />
    <g filter="url(#blur)">
      <circle cx="${cx1}" cy="${cy1}" r="${Math.round(w * 0.52)}" fill="url(#spot1)" />
      <circle cx="${cx2}" cy="${cy2}" r="${Math.round(w * 0.48)}" fill="url(#spot2)" />
      ${orbs}
    </g>
    ${ribbons}
    ${rings}
    <rect width="${w}" height="${h}" fill="url(#bg)" opacity="0.16" />
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function extractGeneratedImageDataUrl(interaction: unknown): string | null {
  const obj = interaction as {
    output_image?: { data?: string; mime_type?: string };
    steps?: Array<{
      type?: string;
      content?: Array<{ type?: string; data?: string; mime_type?: string }>;
    }>;
  } | null;

  if (obj?.output_image?.data) {
    const mime = obj.output_image.mime_type || 'image/png';
    return `data:${mime};base64,${obj.output_image.data}`;
  }

  for (const step of obj?.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'image' && block.data) {
          const mime = block.mime_type || 'image/png';
          return `data:${mime};base64,${block.data}`;
        }
      }
    }
  }
  return null;
}

export async function generatePosterBackgroundImage(
  profile: BusinessProfile,
  aspectRatio: '1:1' | '9:16' | '3:4',
  seedValue = Date.now()
): Promise<GeneratedPosterArtwork> {
  const safeProfile = sanitizeProfile(profile);
  const promptUsed = `Ultra-clean, dramatic editorial studio photography and sculptural 3D lighting textures representing ${safeProfile.industry} for ${safeProfile.businessName} in ${safeProfile.location}, ${safeProfile.brandTone} aesthetic mood, high contrast architectural shadows, rich tactile surfaces, zero text, zero words, zero logos, zero watermarks (variation #${seedValue % 997}).`;

  const apiKey = getClientApiKey();
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey });
    const candidateModels = ['gemini-3.1-flash-lite-image', 'gemini-2.5-flash-image'];

    for (const modelName of candidateModels) {
      try {
        const interaction = await ai.interactions.create({
          model: modelName,
          input: promptUsed,
          response_format: {
            type: 'image',
            aspect_ratio: aspectRatio,
          },
          store: false,
        });

        const dataUrl = extractGeneratedImageDataUrl(interaction);
        if (dataUrl) {
          return { dataUrl, source: 'gemini', promptUsed };
        }
      } catch {
        // Fall through cleanly to next model or bespoke procedural studio artwork
      }
    }
  }

  return {
    dataUrl: buildProceduralPosterSvgDataUrl(safeProfile, aspectRatio, seedValue),
    source: 'procedural',
    promptUsed,
  };
}
