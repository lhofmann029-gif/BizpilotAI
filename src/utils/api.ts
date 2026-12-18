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
  const validTones = new Set(['Friendly', 'Luxury', 'Bold', 'Professional']);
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
