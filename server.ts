import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { buildRefinePrompt, buildToolPrompt, type ApiToolKey } from './server/toolPrompts.ts';
import type { BusinessProfile } from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_TOOLS: ReadonlySet<string> = new Set([
  'social',
  'social_video',
  'review',
  'followup',
  'ads',
  'sop',
  'prompt',
  'flyer_copy',
  'pricing',
]);

const ALLOWED_VIDEO_MIMES: ReadonlySet<string> = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_GEMINI_API_KEY');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

type InteractionInput =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'video'; mime_type: string; data: string }
    >;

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

  return String(rawText ?? '').trim();
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: {
    input: InteractionInput;
    systemInstruction: string;
    schema?: Record<string, unknown>;
    thinkingLevel?: 'low' | 'medium' | 'high';
    plainText?: boolean;
  }
): Promise<string> {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: params.input,
        system_instruction: params.systemInstruction,
        generation_config: {
          thinking_level: params.thinkingLevel ?? 'low',
        },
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
  const windowSignHook = extractTag('WINDOW_SIGN') || headline.split(/\s+/).slice(0, 6).join(' ');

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

function normalizeServerProfile(raw?: Partial<BusinessProfile> | null): BusinessProfile {
  const validTones = new Set(['Friendly', 'Luxury', 'Bold', 'Professional']);
  const tone =
    typeof raw?.brandTone === 'string' && validTones.has(raw.brandTone)
      ? (raw.brandTone as BusinessProfile['brandTone'])
      : 'Friendly';
  return {
    businessName: String(raw?.businessName ?? '').trim() || 'our local business',
    industry: String(raw?.industry ?? '').trim() || 'Local Service Business',
    location: String(raw?.location ?? '').trim() || 'Local Service Area',
    servicesAndPricing: String(raw?.servicesAndPricing ?? '').trim() || 'Core services',
    brandTone: tone,
  };
}

async function startServer() {
  const app = express();
  // Allow up to 25MB JSON payloads to accommodate base64-encoded video clips up to 15MB
  app.use(express.json({ limit: '25mb' }));

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && typeof err === 'object' && 'status' in err) {
        const httpErr = err as { status?: number; message?: string };
        res.status(httpErr.status || 400).json({
          error: httpErr.message || 'Invalid JSON request body.',
        });
        return;
      }
      next(err);
    }
  );

  app.post('/api/generate', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        tool?: string;
        profile?: Partial<BusinessProfile>;
        payload?: Record<string, unknown>;
      };

      if (!body.tool || !VALID_TOOLS.has(body.tool)) {
        res.status(400).json({ error: 'Invalid or missing tool identifier.' });
        return;
      }

      const profile = normalizeServerProfile(body.profile);
      const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};
      const ai = getGeminiClient();
      const promptConfig = buildToolPrompt(body.tool as ApiToolKey, profile, payload);

      let input: InteractionInput = promptConfig.userPrompt;

      if (body.tool === 'social_video' && payload.videoData && payload.videoMimeType) {
        const videoData = String(payload.videoData);
        const videoMimeType = String(payload.videoMimeType).toLowerCase();

        if (!ALLOWED_VIDEO_MIMES.has(videoMimeType)) {
          res.status(400).json({
            error: 'Unsupported video format. Please upload an .mp4, .mov, or .webm clip.',
          });
          return;
        }

        // Approximate decoded byte length check (15MB max)
        const approxBytes = Math.ceil((videoData.length * 3) / 4);
        if (approxBytes > 15 * 1024 * 1024 + 1024) {
          res.status(400).json({
            error: 'Video clip exceeds the 15MB limit. Please trim or compress the clip and try again.',
          });
          return;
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

      const isPlainPromo = body.tool === 'ads';
      const rawOutput = await callGeminiWithRetry(ai, {
        input,
        systemInstruction: promptConfig.systemInstruction,
        schema: isPlainPromo ? undefined : promptConfig.schema,
        plainText: isPlainPromo,
        thinkingLevel: body.tool === 'social' && payload.duration === '30' ? 'medium' : 'low',
      });

      const parsed = isPlainPromo
        ? parsePlainTextPromoResponse(rawOutput, profile.businessName)
        : parseGeminiJson(rawOutput);
      res.json({ result: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);

      if (message === 'MISSING_GEMINI_API_KEY') {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
        });
        return;
      }

      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('API key not valid')
      ) {
        res.status(401).json({
          error:
            'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error:
            'API rate limit or quota reached. Please wait a moment and try again.',
        });
        return;
      }

      console.error('[/api/generate] Error:', err);
      res.status(500).json({
        error:
          message && message.length < 180
            ? `Failed to generate content: ${message}`
            : 'Failed to generate content. Please check your inputs and try again.',
      });
    }
  });

  app.post('/api/refine', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        tool?: string;
        profile?: Partial<BusinessProfile>;
        currentResult?: unknown;
        refineMode?: string;
      };

      if (!body.tool || !VALID_TOOLS.has(body.tool)) {
        res.status(400).json({ error: 'Invalid or missing tool identifier.' });
        return;
      }

      const validRefineModes = new Set(['shorter', 'persuasive', 'luxury', 'spanish']);
      if (!body.refineMode || !validRefineModes.has(body.refineMode)) {
        res.status(400).json({ error: 'Invalid refinement mode.' });
        return;
      }

      if (!body.currentResult || typeof body.currentResult !== 'object') {
        res.status(400).json({ error: 'Missing existing output to refine.' });
        return;
      }

      const profile = normalizeServerProfile(body.profile);

      const ai = getGeminiClient();
      const promptConfig = buildRefinePrompt(
        body.tool as ApiToolKey,
        profile,
        body.currentResult,
        body.refineMode as 'shorter' | 'persuasive' | 'luxury' | 'spanish'
      );

      const rawJson = await callGeminiWithRetry(ai, {
        input: promptConfig.userPrompt,
        systemInstruction: promptConfig.systemInstruction,
        schema: promptConfig.schema,
        thinkingLevel: 'low',
      });

      const parsed = parseGeminiJson(rawJson);
      res.json({ result: parsed });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);

      if (message === 'MISSING_GEMINI_API_KEY') {
        res.status(500).json({
          error:
            'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.',
        });
        return;
      }

      if (
        message.includes('PERMISSION_DENIED') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('API key not valid')
      ) {
        res.status(401).json({
          error:
            'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'API rate limit reached. Please wait a moment and try again.',
        });
        return;
      }

      console.error('[/api/refine] Error:', err);
      res.status(500).json({
        error: 'Failed to refine output. Please try again.',
      });
    }
  });

  app.get('/robots.txt', (_req, res) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'robots.txt');
    const devPath = path.resolve(process.cwd(), 'public', 'robots.txt');
    const filePath = fs.existsSync(devPath) ? devPath : prodPath;
    if (fs.existsSync(filePath)) {
      res.type('text/plain; charset=utf-8').sendFile(filePath);
    } else {
      res
        .type('text/plain; charset=utf-8')
        .send(
          'User-agent: *\nAllow: /\n\nSitemap: https://ais-pre-2yuuigcyu35rbrr4umc3ri-580149974599.us-east1.run.app/sitemap.xml\n'
        );
    }
  });

  app.get('/sitemap.xml', (_req, res) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'sitemap.xml');
    const devPath = path.resolve(process.cwd(), 'public', 'sitemap.xml');
    const filePath = fs.existsSync(devPath) ? devPath : prodPath;
    if (fs.existsSync(filePath)) {
      res.type('application/xml; charset=utf-8').sendFile(filePath);
    } else {
      res.status(404).send('Sitemap not found.');
    }
  });

  app.get('/logo.png', (_req, res) => {
    const prodPath = path.resolve(process.cwd(), 'dist', 'logo.png');
    const devPath = path.resolve(process.cwd(), 'public', 'logo.png');
    const assetFallbackPath = path.resolve(
      process.cwd(),
      'public',
      'assets',
      'aistudio',
      'Neon_Orbit_AI_Mascot_Logo_80b66aeb.png'
    );
    const filePath = fs.existsSync(devPath)
      ? devPath
      : fs.existsSync(prodPath)
        ? prodPath
        : assetFallbackPath;
    if (fs.existsSync(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.type('image/png').sendFile(filePath);
    } else {
      res.status(404).send('Logo not found.');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BizPilot AI server listening on http://localhost:${PORT}`);
  });
}

startServer();
