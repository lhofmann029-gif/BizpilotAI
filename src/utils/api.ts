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

export async function generateToolOutput<T>(
  tool: ApiToolName,
  profile: BusinessProfile,
  payload: Record<string, unknown>
): Promise<T> {
  const response = await fetch('/api/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool, profile, payload }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    result?: T;
    error?: string;
  };

  if (!response.ok || !data.result) {
    throw new Error(data.error || 'Unable to generate content. Please try again.');
  }

  return data.result;
}

export async function refineToolOutput<T>(
  tool: ApiToolName,
  profile: BusinessProfile,
  currentResult: T,
  refineMode: RefineMode
): Promise<T> {
  const response = await fetch('/api/refine', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool, profile, currentResult, refineMode }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    result?: T;
    error?: string;
  };

  if (!response.ok || !data.result) {
    throw new Error(data.error || 'Unable to refine output. Please try again.');
  }

  return data.result;
}
