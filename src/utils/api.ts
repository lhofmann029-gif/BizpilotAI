import type { BusinessProfile } from '../types';

export type ApiToolName =
  | 'social'
  | 'social_video'
  | 'review'
  | 'followup'
  | 'ads'
  | 'sop'
  | 'prompt';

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
