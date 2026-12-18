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

function formatHttpErrorMessage(status: number, serverMessage?: string): string {
  if (serverMessage && serverMessage.trim()) {
    return serverMessage.trim();
  }
  if (status === 401) {
    return 'Gemini API key was rejected or invalid. Please check GEMINI_API_KEY in Settings > Secrets.';
  }
  if (status === 413) {
    return 'Request payload was too large (try a shorter video under 10MB or use text description mode).';
  }
  if (status === 429) {
    return 'Gemini AI rate limit reached. Please wait a few seconds and try again.';
  }
  if (status === 500) {
    return 'Server error: verify that GEMINI_API_KEY is configured in Settings > Secrets and try again.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return 'The AI service is temporarily busy or timed out. Please try again in a moment.';
  }
  return 'Unable to generate content right now. Please check your connection and try again.';
}

async function postApiJson<T>(
  endpoint: string,
  bodyPayload: Record<string, unknown>,
  fallbackLabel: string
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as {
      result?: T;
      error?: string;
    };

    if (!response.ok || !data.result) {
      throw new Error(formatHttpErrorMessage(response.status, data.error) || fallbackLabel);
    }

    return data.result;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'The AI request timed out. If analyzing a video on mobile, try describing your clip in text mode or using a shorter clip.'
      );
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Network connection lost while contacting BizPilot AI. Please check your internet connection and try again.'
      );
    }
    throw err instanceof Error ? err : new Error(fallbackLabel);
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
    { tool, profile, payload },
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
    { tool, profile, currentResult, refineMode },
    'Unable to refine output. Please try again.'
  );
}
