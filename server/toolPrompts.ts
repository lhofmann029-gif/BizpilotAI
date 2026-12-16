import type { BusinessProfile } from '../src/types.ts';

export type ApiToolKey = 'social' | 'review' | 'followup' | 'ads' | 'sop' | 'prompt';

export interface ToolPromptConfig {
  systemInstruction: string;
  userPrompt: string;
  schema: Record<string, unknown>;
}

function formatProfileBlock(profile: BusinessProfile): string {
  return [
    `Business Name: ${profile.businessName || 'Local Business'}`,
    `Industry / Niche: ${profile.industry || 'Local Service Business'}`,
    `City / Location: ${profile.location || 'Local Area'}`,
    `Core Services & Pricing: ${profile.servicesAndPricing || 'Standard services'}`,
    `Brand Tone: ${profile.brandTone || 'Friendly'}`,
  ].join('\n');
}

export function buildToolPrompt(
  tool: ApiToolKey,
  profile: BusinessProfile,
  payload: Record<string, unknown>
): ToolPromptConfig {
  const profileContext = formatProfileBlock(profile);

  switch (tool) {
    case 'social': {
      const duration = payload.duration === '30' ? 30 : 7;
      const focus = String(payload.focus || '').trim();
      return {
        systemInstruction:
          'You are an elite local-business social media strategist and copywriter. You write scroll-stopping Instagram Reels hooks, high-converting captions, local hashtags, and neighborhood promotion ideas tailored specifically to the business profile, city, services, pricing, and brand tone. Never use generic filler.',
        userPrompt: `Create a complete ${duration}-day social media content calendar for this business:\n\n${profileContext}\n\nCampaign Focus / Notes: ${focus || 'Balanced mix of authority, behind-the-scenes, social proof, and booking offers'}\n\nRequirements:\n- Generate exactly ${duration} daily posts (Day 1 through Day ${duration}).\n- Keep each caption punchy, ready to copy-paste, and matched to the ${profile.brandTone} brand tone.\n- Include local city references (${profile.location}) and real services/pricing where helpful.\n- Provide 5–7 relevant local + niche hashtags per post (formatted with #).`,
        schema: {
          type: 'object',
          properties: {
            strategySummary: {
              type: 'string',
              description: 'A crisp 2-sentence overview of the content mix and local growth angle.',
            },
            posts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  day: { type: 'integer' },
                  theme: { type: 'string', description: 'e.g. Behind the Scenes, Client Transformation, Local Offer' },
                  format: { type: 'string', description: 'e.g. Instagram Reel, Carousel, Story Sequence, Local Post' },
                  reelHook: { type: 'string', description: 'Opening 3-second spoken or on-screen hook' },
                  caption: { type: 'string', description: 'Ready-to-post caption with clear CTA' },
                  hashtags: { type: 'array', items: { type: 'string' } },
                  localPromoIdea: { type: 'string', description: 'Actionable local tie-in or micro-offer idea' },
                },
                required: ['day', 'theme', 'format', 'reelHook', 'caption', 'hashtags', 'localPromoIdea'],
              },
            },
          },
          required: ['strategySummary', 'posts'],
        },
      };
    }

    case 'review': {
      const reviewText = String(payload.reviewText || '').trim();
      const rating = Number(payload.rating || 5);
      const reviewerName = String(payload.reviewerName || '').trim();
      return {
        systemInstruction:
          'You are a Google Business Profile reputation and local SEO specialist. You craft authentic, thoughtful review replies that protect brand reputation, delight customers, and naturally reinforce local search keywords without sounding robotic.',
        userPrompt: `Write 3 tailored Google Business Profile review replies for this business:\n\n${profileContext}\n\nCustomer Rating: ${rating} out of 5 stars\nReviewer Name: ${reviewerName || 'Valued Client'}\nCustomer Review:\n"""\n${reviewText}\n"""\n\nRequirements:\nProvide exactly 3 responses:\n1. "Short & Gracious" (2-3 crisp sentences, warm and quick to read)\n2. "Warm & Personal" (thoughtful, empathetic, addresses specifics from their review in the ${profile.brandTone} tone)\n3. "SEO-Boosted" (naturally weaves in Business Name, ${profile.location}, and 1-2 relevant services without keyword stuffing; if the review is negative/low-star, remains de-escalating, accountable, and invites offline resolution while still mentioning the business name and care standards).`,
        schema: {
          type: 'object',
          properties: {
            sentimentSummary: {
              type: 'string',
              description: 'Brief 1-sentence read on the review tone and key points to address.',
            },
            responses: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  style: { type: 'string', description: 'Short | Warm | SEO-Boosted' },
                  label: { type: 'string', description: 'Human-friendly title for the option' },
                  body: { type: 'string', description: 'Ready-to-paste Google review reply' },
                  seoKeywordsUsed: { type: 'array', items: { type: 'string' } },
                },
                required: ['style', 'label', 'body', 'seoKeywordsUsed'],
              },
            },
          },
          required: ['sentimentSummary', 'responses'],
        },
      };
    }

    case 'followup': {
      const scenario = String(payload.scenario || 'Unpaid Quote / Estimate').trim();
      const leadDetails = String(payload.leadDetails || '').trim();
      return {
        systemInstruction:
          'You are a high-converting local service sales & retention copywriter. You write natural, non-pushy SMS, Email, and DM follow-up sequences that recover lost revenue, reduce no-shows, and reactivate past clients.',
        userPrompt: `Create a complete multi-channel follow-up sequence for this business:\n\n${profileContext}\n\nFollow-Up Scenario: ${scenario}\nSpecific Context / Lead Details: ${leadDetails || 'Standard prospect inquiring about core services'}\n\nRequirements:\n- Include 5 sequential touchpoints mixing SMS, Email, and Instagram/Facebook DM.\n- Use placeholders like [First Name] where appropriate.\n- Keep SMS messages under 320 characters so they feel human and readable.\n- Match the ${profile.brandTone} brand tone and reference real services/location naturally.`,
        schema: {
          type: 'object',
          properties: {
            sequenceTitle: { type: 'string' },
            strategyNote: { type: 'string', description: '1-2 sentences explaining the cadence and psychology.' },
            touchpoints: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  timing: { type: 'string', description: 'e.g. Same Day (Within 2 Hours), Day 2, Day 5' },
                  channel: { type: 'string', description: 'SMS | Email | DM' },
                  subject: { type: 'string', description: 'Email subject line or empty string for SMS/DM' },
                  message: { type: 'string', description: 'Full copy-pasteable message' },
                  goal: { type: 'string', description: 'What this specific touchpoint accomplishes' },
                },
                required: ['timing', 'channel', 'subject', 'message', 'goal'],
              },
            },
          },
          required: ['sequenceTitle', 'strategyNote', 'touchpoints'],
        },
      };
    }

    case 'ads': {
      const offerGoal = String(payload.offerGoal || '').trim();
      const focusType = String(payload.focusType || 'Full Campaign Pack').trim();
      return {
        systemInstruction:
          'You are a direct-response local marketing copywriter who has written profitable Meta ads, landing pages, and seasonal offers for thousands of local brick-and-mortar and service businesses.',
        userPrompt: `Create high-converting ad, website, and offer copy for this business:\n\n${profileContext}\n\nFocus Deliverable: ${focusType}\nSpecific Offer / Goal: ${offerGoal || 'Drive local bookings and new client consultations using core services'}\n\nRequirements:\n- Generate 3 Meta (Facebook/Instagram) Ad variations with distinct angles, primary text, headline, and CTA.\n- Generate 3 Website Landing Page Hero Headlines with matching subheadlines and local proof lines.\n- Generate 2 Seasonal Promo Offers with compelling names, hooks, clear terms, and urgency lines.`,
        schema: {
          type: 'object',
          properties: {
            angleSummary: { type: 'string' },
            metaAds: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  angle: { type: 'string' },
                  primaryText: { type: 'string' },
                  headline: { type: 'string' },
                  callToAction: { type: 'string' },
                },
                required: ['angle', 'primaryText', 'headline', 'callToAction'],
              },
            },
            landingHeadlines: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  subheadline: { type: 'string' },
                  proofLine: { type: 'string' },
                },
                required: ['headline', 'subheadline', 'proofLine'],
              },
            },
            seasonalOffers: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  offerName: { type: 'string' },
                  hook: { type: 'string' },
                  terms: { type: 'string' },
                  urgencyLine: { type: 'string' },
                },
                required: ['offerName', 'hook', 'terms', 'urgencyLine'],
              },
            },
          },
          required: ['angleSummary', 'metaAds', 'landingHeadlines', 'seasonalOffers'],
        },
      };
    }

    case 'sop': {
      const sopType = String(payload.sopType || 'Opening & Closing Checklist').trim();
      const customNotes = String(payload.customNotes || '').trim();
      return {
        systemInstruction:
          'You are a small-business operations consultant who creates clear, practical, staff-ready Standard Operating Procedures (SOPs), training checklists, and front-desk scripts that employees actually follow.',
        userPrompt: `Build a complete, printable Staff SOP & Training Checklist for this business:\n\n${profileContext}\n\nSOP Type: ${sopType}\nSpecific Rules / Notes: ${customNotes || 'Standard best practices for high-touch customer service and operational consistency'}\n\nRequirements:\n- Include 6–10 concrete, chronological checklist steps with clear verification criteria.\n- Include 2 word-for-word staff scripts relevant to this SOP (e.g., phone greeting, objection handling, or handoff).\n- Include 4 concise Quality Standards for team accountability.`,
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            purpose: { type: 'string' },
            roleOwner: { type: 'string', description: 'e.g. Front Desk Coordinator, Lead Technician, All Staff' },
            estimatedTime: { type: 'string', description: 'e.g. 15 mins daily, 3 mins per call' },
            checklist: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  stepNumber: { type: 'integer' },
                  action: { type: 'string' },
                  detail: { type: 'string' },
                  verifyCriteria: { type: 'string' },
                },
                required: ['stepNumber', 'action', 'detail', 'verifyCriteria'],
              },
            },
            scripts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  situation: { type: 'string' },
                  scriptText: { type: 'string' },
                },
                required: ['situation', 'scriptText'],
              },
            },
            qualityStandards: { type: 'array', items: { type: 'string' } },
          },
          required: ['title', 'purpose', 'roleOwner', 'estimatedTime', 'checklist', 'scripts', 'qualityStandards'],
        },
      };
    }

    case 'prompt': {
      const targetModel = String(payload.targetModel || 'Claude').trim();
      const taskGoal = String(payload.taskGoal || '').trim();
      const outputNeeds = String(payload.outputNeeds || '').trim();
      const isClaude = targetModel.toLowerCase().includes('claude');
      return {
        systemInstruction:
          'You are a Master AI Prompt Architect. You engineer precision, copy-paste-ready system and task prompts tailored to specific LLM architectures (XML-tagged prompts for Claude; structured Markdown system directives for ChatGPT and Gemini) pre-loaded with the user’s exact business context.',
        userPrompt: `Architect a master prompt for ${targetModel} tailored to this business:\n\n${profileContext}\n\nTarget AI Tool: ${targetModel}\nOwner's Goal / Task: ${taskGoal}\nDesired Output / Constraints: ${outputNeeds || 'Actionable, ready-to-use business deliverable'}\n\nRequirements:\n- ${isClaude ? 'Use authentic XML tags inside masterPrompt (<role>, <business_context>, <task>, <process>, <constraints>, <output_format>) optimized for Claude.' : `Use crisp, structured Markdown sections (## Role, ## Business Context, ## Objective, ## Step-by-Step Instructions, ## Constraints, ## Output Format) optimized for ${targetModel}.`}\n- Embed the saved Business Profile details directly inside the prompt so the owner never has to re-type them.\n- Include 3 practical tips on how to iterate or get the best output from this prompt.`,
        schema: {
          type: 'object',
          properties: {
            promptTitle: { type: 'string' },
            targetModel: { type: 'string' },
            whyItWorks: { type: 'string' },
            masterPrompt: { type: 'string', description: 'The complete engineered prompt ready to copy and paste' },
            usageTips: { type: 'array', items: { type: 'string' } },
          },
          required: ['promptTitle', 'targetModel', 'whyItWorks', 'masterPrompt', 'usageTips'],
        },
      };
    }
  }
}
