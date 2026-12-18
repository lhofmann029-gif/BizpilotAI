import type { BusinessProfile, RefineMode } from '../types';

export type ApiToolKey =
  | 'social'
  | 'social_video'
  | 'review'
  | 'followup'
  | 'ads'
  | 'sop'
  | 'prompt'
  | 'flyer_copy'
  | 'pricing';

export interface ToolPromptConfig {
  systemInstruction: string;
  userPrompt: string;
  schema: Record<string, unknown>;
}

function buildStrictBusinessLock(profile: BusinessProfile): string {
  const name = String(profile?.businessName || '').trim() || 'our local business';
  const industry = String(profile?.industry || '').trim() || 'local business';
  const city = String(profile?.location || '').trim() || 'their local service area';
  const tone = String(profile?.brandTone || 'Friendly').trim() || 'Friendly';
  return `You are the dedicated AI assistant exclusively for ${name}, a ${industry} located in ${city}. Never mention, invent, or reference any other business name, industry, or unrelated services. Strictly use only ${name}'s services, pricing, location (${city}), and ${tone} brand voice.`;
}

function formatProfileBlock(profile: BusinessProfile): string {
  return [
    `Business Name: ${String(profile?.businessName || '').trim() || 'Not provided'}`,
    `What Business Does / Industry: ${String(profile?.industry || '').trim() || 'Not provided'}`,
    `City / Location: ${String(profile?.location || '').trim() || 'Not provided'}`,
    `Main Products or Services: ${String(profile?.servicesAndPricing || '').trim() || 'Core offerings'}`,
    `Brand Voice: ${String(profile?.brandTone || 'Friendly').trim() || 'Friendly'}`,
  ].join('\n');
}

export function buildToolPrompt(
  tool: ApiToolKey,
  profile: BusinessProfile,
  payload: Record<string, unknown>
): ToolPromptConfig {
  const profileContext = formatProfileBlock(profile);
  const businessLock = buildStrictBusinessLock(profile);
  const safeLocation = String(profile?.location || '').trim() || 'their local service area';
  const safeIndustry = String(profile?.industry || '').trim() || 'local business';
  const safeTone = String(profile?.brandTone || 'Friendly').trim() || 'Friendly';

  const finalize = (config: ToolPromptConfig): ToolPromptConfig => ({
    ...config,
    systemInstruction: `${businessLock}\n\n${config.systemInstruction}`,
  });

  switch (tool) {
    case 'social_video': {
      const hasVideo = Boolean(payload.videoData && payload.videoMimeType);
      const description = String(payload.description || '').trim();
      return finalize({
        systemInstruction:
          'You are an elite short-form video strategist and social media copywriter (Instagram Reels & TikTok). Watch/analyze the uploaded video clip carefully (every visual scene, action, service, and setting) and combine it with the Business Setup to write scroll-stopping on-screen text hooks, ready-to-paste captions, niche + local hashtags, and a high-converting call-to-action.',
        userPrompt: `${
          hasVideo
            ? 'Watch and analyze the attached short video clip for this business:'
            : 'Based on the video description below, craft a short-form Reels/TikTok launch pack for this business:'
        }\n\n${profileContext}\n\nOwner's Video Description / Notes: ${
          description ||
          (hasVideo
            ? 'Analyze the visual content in the uploaded video clip.'
            : 'Showcase our core service and results.')
        }\n\nRequirements:\n- First summarize what is visible in the video (or recommended visual framing if text-only) in 1–2 specific sentences.\n- Provide exactly 5 scroll-stopping on-screen text hooks (short, punchy lines meant to appear in the first 2 seconds of the Reel/TikTok).\n- Provide exactly 3 ready-to-paste Instagram/TikTok captions with distinct angles (e.g., Story/Relatable, Educational/Value, Direct Offer) matched to the ${safeTone} brand voice.\n- Provide 8–12 niche + local hashtags tailored to ${safeLocation} and ${safeIndustry} (all starting with #).\n- Provide 1 clear, tailored Call-To-Action (CTA) that drives local DMs, bookings, or calls.`,
        schema: {
          type: 'object',
          properties: {
            videoObservations: {
              type: 'string',
              description: '1-2 sentences describing what happens visually in the video clip.',
            },
            onScreenHooks: {
              type: 'array',
              items: { type: 'string' },
              description: '5 punchy on-screen text hooks for the first 2 seconds of the video.',
            },
            captions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  style: {
                    type: 'string',
                    description: 'e.g. Relatable Story, Value Tip, Direct Booking',
                  },
                  caption: {
                    type: 'string',
                    description: 'Ready-to-paste Instagram/TikTok caption',
                  },
                },
                required: ['style', 'caption'],
              },
            },
            hashtags: {
              type: 'array',
              items: { type: 'string' },
              description: '8-12 niche and local hashtags starting with #.',
            },
            suggestedCta: {
              type: 'string',
              description: 'One clear call-to-action line tailored to this business.',
            },
          },
          required: [
            'videoObservations',
            'onScreenHooks',
            'captions',
            'hashtags',
            'suggestedCta',
          ],
        },
      });
    }

    case 'social': {
      const duration = payload.duration === '30' ? 30 : 7;
      const focus = String(payload.focus || '').trim();
      return finalize({
        systemInstruction:
          'You are an elite social media strategist and copywriter. You write scroll-stopping Instagram Reels hooks, high-converting captions, local hashtags, and neighborhood promotion ideas tailored specifically to the saved business setup, city/service area, services, pricing, and brand voice. Never use generic filler or invent unrelated examples.',
        userPrompt: `Create a complete ${duration}-day social media content calendar for this business:\n\n${profileContext}\n\nCampaign Focus / Notes: ${focus || 'Balanced mix of authority, behind-the-scenes, social proof, and booking offers'}\n\nRequirements:\n- Generate exactly ${duration} daily posts (Day 1 through Day ${duration}).\n- Keep each caption punchy, ready to copy-paste, and matched to the ${safeTone} brand voice.\n- Include local city references (${safeLocation}) and real services/pricing where helpful.\n- Provide 5–7 relevant local + niche hashtags per post (formatted with #).`,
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
                  theme: {
                    type: 'string',
                    description: 'e.g. Behind the Scenes, Client Transformation, Local Offer',
                  },
                  format: {
                    type: 'string',
                    description: 'e.g. Instagram Reel, Carousel, Story Sequence, Local Post',
                  },
                  reelHook: {
                    type: 'string',
                    description: 'Opening 3-second spoken or on-screen hook',
                  },
                  caption: {
                    type: 'string',
                    description: 'Ready-to-post caption with clear CTA',
                  },
                  hashtags: { type: 'array', items: { type: 'string' } },
                  localPromoIdea: {
                    type: 'string',
                    description: 'Actionable local tie-in or micro-offer idea',
                  },
                },
                required: [
                  'day',
                  'theme',
                  'format',
                  'reelHook',
                  'caption',
                  'hashtags',
                  'localPromoIdea',
                ],
              },
            },
          },
          required: ['strategySummary', 'posts'],
        },
      });
    }

    case 'review': {
      const reviewText = String(payload.reviewText || '').trim();
      const rating = Number(payload.rating || 5);
      const reviewerName = String(payload.reviewerName || '').trim();
      return finalize({
        systemInstruction:
          'You are a Google Business Profile reputation and local SEO specialist. You craft authentic, thoughtful review replies that protect brand reputation, delight customers, and naturally reinforce local search keywords without sounding robotic.',
        userPrompt: `Write 3 tailored Google Business Profile review replies for this business:\n\n${profileContext}\n\nCustomer Rating: ${rating} out of 5 stars\nReviewer Name: ${reviewerName || 'Valued Client'}\nCustomer Review:\n"""\n${reviewText}\n"""\n\nRequirements:\nProvide exactly 3 responses:\n1. "Short & Gracious" (2-3 crisp sentences, warm and quick to read)\n2. "Warm & Personal" (thoughtful, empathetic, addresses specifics from their review in the ${safeTone} voice)\n3. "SEO-Boosted" (naturally weaves in Business Name, ${safeLocation}, and 1-2 relevant services without keyword stuffing; if the review is negative/low-star, remains de-escalating, accountable, and invites offline resolution while still mentioning the business name and care standards).`,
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
      });
    }

    case 'followup': {
      const scenario = String(payload.scenario || 'Unpaid Quote / Estimate').trim();
      const leadDetails = String(payload.leadDetails || '').trim();
      return finalize({
        systemInstruction:
          'You are a high-converting local service sales & retention copywriter. You write natural, non-pushy SMS, Email, and DM follow-up sequences that recover lost revenue, reduce no-shows, and reactivate past clients.',
        userPrompt: `Create a complete multi-channel follow-up sequence for this business:\n\n${profileContext}\n\nFollow-Up Scenario: ${scenario}\nSpecific Context / Lead Details: ${leadDetails || 'Standard prospect inquiring about core services'}\n\nRequirements:\n- Include 5 sequential touchpoints mixing SMS, Email, and Instagram/Facebook DM.\n- Use placeholders like [First Name] where appropriate.\n- Keep SMS messages under 320 characters so they feel human and readable.\n- Match the ${safeTone} brand voice and reference real services/location naturally.`,
        schema: {
          type: 'object',
          properties: {
            sequenceTitle: { type: 'string' },
            strategyNote: {
              type: 'string',
              description: '1-2 sentences explaining the cadence and psychology.',
            },
            touchpoints: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  timing: {
                    type: 'string',
                    description: 'e.g. Same Day (Within 2 Hours), Day 2, Day 5',
                  },
                  channel: { type: 'string', description: 'SMS | Email | DM' },
                  subject: {
                    type: 'string',
                    description: 'Email subject line or empty string for SMS/DM',
                  },
                  message: { type: 'string', description: 'Full copy-pasteable message' },
                  goal: { type: 'string', description: 'What this specific touchpoint accomplishes' },
                },
                required: ['timing', 'channel', 'subject', 'message', 'goal'],
              },
            },
          },
          required: ['sequenceTitle', 'strategyNote', 'touchpoints'],
        },
      });
    }

    case 'ads': {
      const campaignGoal = String(payload.campaignGoal || 'New Customer Special').trim();
      const businessLabel = String(profile?.businessName || '').trim() || 'our local business';
      const offerDetail =
        String(payload.offerDetail || '').trim() ||
        `a special limited-time welcome offer for new local customers at ${businessLabel}`;
      return finalize({
        systemInstruction:
          'You are a direct-response local promotion strategist. Return plain text only (no JSON, no code fences, no markdown backticks) using the exact section tags requested.',
        userPrompt: `Build a Local Promo Campaign strictly for ${businessLabel}:\n\n${profileContext}\n\nCampaign Goal: ${campaignGoal}\nOffer Detail: ${offerDetail}\n\nFormat your reply as plain text with these exact 6 section markers on their own lines:\n\n[HEADLINE]\n(Attention-grabbing Facebook/Instagram headline referencing the offer and ${safeLocation})\n\n[BODY]\n(Persuasive social ad body matched to the ${safeTone} brand voice and referencing real offerings)\n\n[CTA]\n(Short clear call-to-action phrase, e.g. Scan or Tap to Claim Now)\n\n[VIP_SUBJECT]\n(Short 4-7 word VIP email/text subject line)\n\n[VIP_MESSAGE]\n(EXACTLY 3 clear sentences written for past customers to redeem this VIP offer)\n\n[WINDOW_SIGN]\n(Punchy 3-6 word counter card or storefront window sign headline)`,
        schema: {
          type: 'object',
          properties: {
            socialAd: {
              type: 'object',
              properties: {
                headline: { type: 'string' },
                body: { type: 'string' },
                cta: { type: 'string' },
              },
              required: ['headline', 'body', 'cta'],
            },
            vipBlast: {
              type: 'object',
              properties: {
                subject: { type: 'string' },
                message: { type: 'string' },
              },
              required: ['subject', 'message'],
            },
            windowSignHook: { type: 'string' },
          },
          required: ['socialAd', 'vipBlast', 'windowSignHook'],
        },
      });
    }

    case 'sop': {
      const sopType = String(payload.sopType || 'Opening & Closing Checklist').trim();
      const customNotes = String(payload.customNotes || '').trim();
      return finalize({
        systemInstruction:
          'You are a small-business operations consultant who creates clear, practical, staff-ready Standard Operating Procedures (SOPs), training checklists, and front-desk scripts tailored exclusively to this business.',
        userPrompt: `Build a complete, printable Staff SOP & Training Checklist for this business:\n\n${profileContext}\n\nSOP Type: ${sopType}\nSpecific Rules / Notes: ${customNotes || 'Standard best practices for high-touch customer service and operational consistency'}\n\nRequirements:\n- Include 6–10 concrete, chronological checklist steps with clear verification criteria.\n- Include 2 word-for-word staff scripts relevant to this SOP (e.g., phone greeting, objection handling, or handoff).\n- Include 4 concise Quality Standards for team accountability.`,
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            purpose: { type: 'string' },
            roleOwner: {
              type: 'string',
              description: 'e.g. Front Desk Coordinator, Lead Technician, All Staff',
            },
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
          required: [
            'title',
            'purpose',
            'roleOwner',
            'estimatedTime',
            'checklist',
            'scripts',
            'qualityStandards',
          ],
        },
      });
    }

    case 'prompt': {
      const targetModel = String(payload.targetModel || 'Claude').trim();
      const taskGoal = String(payload.taskGoal || '').trim();
      const outputNeeds = String(payload.outputNeeds || '').trim();
      const isClaude = targetModel.toLowerCase().includes('claude');
      return finalize({
        systemInstruction:
          'You are a Master AI Prompt Architect. You engineer precision, copy-paste-ready system and task prompts tailored to specific LLM architectures (XML-tagged prompts for Claude; structured Markdown system directives for ChatGPT and Gemini) pre-loaded exclusively with this user’s exact business setup.',
        userPrompt: `Architect a master prompt for ${targetModel} tailored to this business:\n\n${profileContext}\n\nTarget AI Tool: ${targetModel}\nOwner's Goal / Task: ${taskGoal}\nDesired Output / Constraints: ${outputNeeds || 'Actionable, ready-to-use business deliverable'}\n\nRequirements:\n- ${isClaude ? 'Use authentic XML tags inside masterPrompt (<role>, <business_context>, <task>, <process>, <constraints>, <output_format>) optimized for Claude.' : `Use crisp, structured Markdown sections (## Role, ## Business Context, ## Objective, ## Step-by-Step Instructions, ## Constraints, ## Output Format) optimized for ${targetModel}.`}\n- Embed the saved Business Setup details directly inside the prompt so the owner never has to re-type them.\n- Include 3 practical tips on how to iterate or get the best output from this prompt.`,
        schema: {
          type: 'object',
          properties: {
            promptTitle: { type: 'string' },
            targetModel: { type: 'string' },
            whyItWorks: { type: 'string' },
            masterPrompt: {
              type: 'string',
              description: 'The complete engineered prompt ready to copy and paste',
            },
            usageTips: { type: 'array', items: { type: 'string' } },
          },
          required: ['promptTitle', 'targetModel', 'whyItWorks', 'masterPrompt', 'usageTips'],
        },
      });
    }

    case 'flyer_copy': {
      const campaignIdea = String(payload.campaignIdea || '').trim();
      return finalize({
        systemInstruction:
          'You are an agency graphic designer and direct-response flyer copywriter. You write ultra-crisp, scannable promo flyer and social banner copy (badge, bold headline, concise subheadline, 3 short bullet highlights, and an action CTA) tailored exclusively to this business.',
        userPrompt: `Write ready-to-design promotional graphic copy for this business:\n\n${profileContext}\n\nOptional Campaign Focus: ${campaignIdea || 'Highlight our signature product or service with a clear local offer'}\n\nRequirements:\n- badgeText: short uppercase eyebrow/discount tag (2-4 words, e.g. LIMITED TIME OFFER).\n- headline: punchy 4-8 word display headline referencing the business's real offering.\n- subheadline: crisp 1-sentence value proposition (max 18 words).\n- bullets: exactly 3 concise bullet points (3-6 words each) highlighting specific benefits or pricing.\n- ctaText: short action button label (3-5 words).`,
        schema: {
          type: 'object',
          properties: {
            badgeText: { type: 'string' },
            headline: { type: 'string' },
            subheadline: { type: 'string' },
            bullets: { type: 'array', items: { type: 'string' } },
            ctaText: { type: 'string' },
          },
          required: ['badgeText', 'headline', 'subheadline', 'bullets', 'ctaText'],
        },
      });
    }

    case 'pricing': {
      const serviceName = String(payload.serviceName || 'Core Offering').trim();
      const totalCost = Number(payload.totalCost || 0);
      const recommendedPrice = Number(payload.recommendedPrice || 0);
      const desiredMargin = Number(payload.desiredMargin || 50);
      const netProfitDollars = Number(payload.netProfitDollars || 0);
      const hoursRequired = Number(payload.hoursRequired || 1);

      return finalize({
        systemInstruction:
          'You are a small-business pricing psychologist and margin strategist. Using ONLY the saved business profile and the user’s calculated cost and margin numbers, architect a profitable 3-tier Good/Better/Best offer menu, psychological charm & anchor pricing recommendations, 3 high-margin checkout upsells, and a confident word-for-word price explanation script.',
        userPrompt: `Create an AI Pricing & Profit Strategy strictly for this business:\n\n${profileContext}\n\nCalculated Offer Numbers:\n- Service / Product Name: ${serviceName}\n- Estimated Hours to Deliver: ${hoursRequired} hrs\n- Total Cost to Deliver (Supplies + Labor): $${totalCost.toFixed(2)}\n- Target Profit Margin: ${desiredMargin}%\n- Calculated Recommended Retail Price: $${recommendedPrice.toFixed(2)}\n- Net Profit Per Sale: $${netProfitDollars.toFixed(2)}\n\nRequirements:\n1. strategyOverview: 1-2 sentences tying their ${desiredMargin}% margin goal to ${safeLocation} and ${safeTone} positioning.\n2. threeTierMenu: exactly 3 tiers: "Good (Basic)", "Better (Most Popular)", and "Best (VIP)". Anchor the "Better (Most Popular)" tier right around $${recommendedPrice.toFixed(2)}, price Basic slightly lower with leaner scope, and price VIP noticeably higher with premium speed/value so customers naturally gravitate to Better.\n3. charmAndAnchorPricing: provide exact psychological charm price tweaks (e.g., ending in 7, 9, or crisp luxury rounding suited to ${safeTone} voice), an anchor tactic, and why it boosts conversions.\n4. upsellIdeas: 3 practical, high-margin add-ons/upsells at checkout tailored to ${serviceName} with suggested price and a 1-sentence pitch.\n5. priceExplanationScript: word-for-word confident script in the ${safeTone} brand voice explaining why $${recommendedPrice.toFixed(2)} delivers standout value without ever discounting.`,
        schema: {
          type: 'object',
          properties: {
            strategyOverview: { type: 'string' },
            threeTierMenu: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  tierLabel: { type: 'string' },
                  packageName: { type: 'string' },
                  price: { type: 'string' },
                  tagline: { type: 'string' },
                  features: { type: 'array', items: { type: 'string' } },
                  marginNote: { type: 'string' },
                },
                required: [
                  'tierLabel',
                  'packageName',
                  'price',
                  'tagline',
                  'features',
                  'marginNote',
                ],
              },
            },
            charmAndAnchorPricing: {
              type: 'object',
              properties: {
                recommendedCharmPrice: { type: 'string' },
                anchorStrategy: { type: 'string' },
                whyItWorks: { type: 'string' },
              },
              required: ['recommendedCharmPrice', 'anchorStrategy', 'whyItWorks'],
            },
            upsellIdeas: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  suggestedPrice: { type: 'string' },
                  pitchLine: { type: 'string' },
                },
                required: ['name', 'suggestedPrice', 'pitchLine'],
              },
            },
            priceExplanationScript: { type: 'string' },
          },
          required: [
            'strategyOverview',
            'threeTierMenu',
            'charmAndAnchorPricing',
            'upsellIdeas',
            'priceExplanationScript',
          ],
        },
      });
    }
  }
}

export function buildRefinePrompt(
  tool: ApiToolKey,
  profile: BusinessProfile,
  currentResult: unknown,
  refineMode: RefineMode
): ToolPromptConfig {
  const baseConfig = buildToolPrompt(tool, profile, {});
  const profileContext = formatProfileBlock(profile);

  const directiveMap: Record<RefineMode, string> = {
    shorter:
      'Rewrite EVERY text item to be 35% to 45% shorter, tighter, and more scannable while preserving every offer, detail, and call-to-action.',
    persuasive:
      'Rewrite EVERY text item to be noticeably more persuasive—stronger emotional hooks, clearer customer outcomes, social proof framing, and compelling calls-to-action without sounding spammy.',
    luxury:
      'Elevate EVERY text item to an upscale, boutique, luxury-hospitality tone—polished, calm authority, elevated vocabulary, zero discounts-bin hype.',
    spanish:
      'Translate ALL generated text values into natural, fluent, idiomatic Spanish tailored to small business customers (keep JSON property keys exact, and keep hashtags in natural Spanish/bilingual local tags).',
  };

  return {
    systemInstruction: `${baseConfig.systemInstruction}\n\nYou are performing a 1-click refinement pass on an existing JSON deliverable. Preserve the exact JSON structure, array lengths, and meaning while applying the requested transformation cleanly.`,
    userPrompt: `Business Setup:\n${profileContext}\n\nRefinement Goal: ${directiveMap[refineMode]}\n\nExisting Deliverable JSON to Refine:\n${JSON.stringify(currentResult)}\n\nReturn the refined deliverable matching the exact JSON schema.`,
    schema: baseConfig.schema,
  };
}
