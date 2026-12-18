import type { BusinessProfile, RefineMode } from '../types';

export type ApiToolName =
  | 'social'
  | 'social_video'
  | 'review'
  | 'followup'
  | 'ads'
  | 'sop'
  | 'prompt'
  | 'flyer_copy'
  | 'pricing';

const REQUEST_TIMEOUT_MS = 75_000;

function sanitizeProfile(profile?: Partial<BusinessProfile> | null): BusinessProfile {
  return {
    businessName: String(profile?.businessName ?? '').trim() || 'our local business',
    industry: String(profile?.industry ?? '').trim() || 'Local Business',
    location: String(profile?.location ?? '').trim() || 'Local Service Area',
    servicesAndPricing: String(profile?.servicesAndPricing ?? '').trim() || 'Core local services',
    brandTone: (profile?.brandTone || 'Friendly') as BusinessProfile['brandTone'],
  };
}

function sanitizePayload(payload?: Record<string, unknown> | null): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  if (!payload || typeof payload !== 'object') return clean;
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string') {
      clean[key] = value.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

function formatHttpErrorMessage(
  status: number,
  serverMessage?: string,
  rawPreview?: string
): string {
  const safeServerMessage = String(serverMessage || '').trim();
  if (safeServerMessage) {
    return safeServerMessage;
  }
  if (status === 401) {
    return 'Gemini API key was rejected or invalid (HTTP 401). Please check GEMINI_API_KEY in Settings > Secrets.';
  }
  if (status === 403) {
    return 'Access denied (HTTP 403). If using a shared preview link on mobile, refresh the page or check permissions.';
  }
  if (status === 413) {
    return 'Request payload was too large (HTTP 413). Try a shorter video under 10MB or use text description mode.';
  }
  if (status === 429) {
    return 'Gemini AI rate limit reached (HTTP 429). Please wait a few seconds and try again.';
  }
  if (status === 500) {
    return 'Server error (HTTP 500): verify that GEMINI_API_KEY is configured in Settings > Secrets and try again.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return `The AI service timed out or was temporarily unavailable (HTTP ${status}). Please try again in a moment.`;
  }
  const safeRawPreview = String(rawPreview || '').trim();
  if (safeRawPreview) {
    return `Request failed (HTTP ${status}): ${safeRawPreview.slice(0, 140)}`;
  }
  return `Unable to generate content (HTTP ${status}). Please check your connection and try again.`;
}

async function postApiJson<T>(
  endpoint: string,
  bodyPayload: Record<string, unknown>,
  fallbackLabel: string
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const requestUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? new URL(endpoint, window.location.origin).toString()
      : endpoint;

  try {
    const response = await fetch(requestUrl, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });

    const rawText = await response.text();
    let data: { result?: T; error?: string } = {};

    if (rawText) {
      try {
        const parsed = JSON.parse(rawText) as { result?: T; error?: string };
        if (parsed && typeof parsed === 'object') {
          data = parsed;
        }
      } catch {
        const trimmed = rawText.trim();
        const looksLikeHtml = /^<!doctype|^<html/i.test(trimmed);
        if (looksLikeHtml) {
          throw new Error(
            response.redirected
              ? `Session expired or preview authentication required (HTTP ${response.status}). Refresh this page and try again.`
              : `Received an unexpected HTML response from the server (HTTP ${response.status}). Please refresh and try again.`
          );
        }
        throw new Error(formatHttpErrorMessage(response.status, undefined, trimmed));
      }
    }

    if (!response.ok || !data.result) {
      throw new Error(formatHttpErrorMessage(response.status, data.error) || fallbackLabel);
    }

    return data.result;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        `Request timed out (${err.message || 'timeout'}). Please try again or shorten your input.`
      );
    }
    if (err instanceof TypeError) {
      const detail = err.message ? ` (${err.message})` : '';
      throw new Error(
        `Network error while contacting BizPilot AI${detail}. Check your mobile connection or refresh and try again.`
      );
    }
    if (err instanceof Error) {
      throw err;
    }
    throw new Error(String(err || fallbackLabel));
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function generateToolOutput<T>(
  tool: ApiToolName,
  profile: BusinessProfile,
  payload: Record<string, unknown>
): Promise<T> {
  return postApiJson<T>(
    '/api/generate',
    {
      tool: String(tool),
      profile: sanitizeProfile(profile),
      payload: sanitizePayload(payload),
    },
    'Unable to generate content. Please try again.'
  );
}

export async function refineToolOutput<T>(
  tool: ApiToolName,
  profile: BusinessProfile,
  currentResult: T,
  refineMode: RefineMode
): Promise<T> {
  return postApiJson<T>(
    '/api/refine',
    {
      tool: String(tool),
      profile: sanitizeProfile(profile),
      currentResult,
      refineMode,
    },
    'Unable to refine output. Please try again.'
  );
}
