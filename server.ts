import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { buildToolPrompt, type ApiToolKey } from './server/toolPrompts.ts';
import type { BusinessProfile } from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const VALID_TOOLS: ReadonlySet<string> = new Set([
  'social',
  'review',
  'followup',
  'ads',
  'sop',
  'prompt',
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

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: {
    input: string;
    systemInstruction: string;
    schema: Record<string, unknown>;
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
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: params.schema,
        },
      });

      const text = interaction.output_text?.trim();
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/generate', async (req, res) => {
    try {
      const body = req.body as {
        tool?: string;
        profile?: BusinessProfile;
        payload?: Record<string, unknown>;
      };

      if (!body.tool || !VALID_TOOLS.has(body.tool)) {
        res.status(400).json({ error: 'Invalid or missing tool identifier.' });
        return;
      }

      const profile: BusinessProfile = body.profile ?? {
        businessName: 'Local Business',
        industry: 'Local Service',
        location: 'United States',
        servicesAndPricing: 'Core services',
        brandTone: 'Friendly',
      };

      const ai = getGeminiClient();
      const promptConfig = buildToolPrompt(
        body.tool as ApiToolKey,
        profile,
        body.payload ?? {}
      );

      const rawJson = await callGeminiWithRetry(ai, {
        input: promptConfig.userPrompt,
        systemInstruction: promptConfig.systemInstruction,
        schema: promptConfig.schema,
      });

      const parsed = JSON.parse(rawJson);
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

      if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')) {
        res.status(401).json({
          error:
            'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
        });
        return;
      }

      if (message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            'API rate limit or quota reached. Please wait a moment and try again.',
        });
        return;
      }

      console.error('[/api/generate] Error:', err);
      res.status(500).json({
        error: 'Failed to generate content. Please check your inputs and try again.',
      });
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
