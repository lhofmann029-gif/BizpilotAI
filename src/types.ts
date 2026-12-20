export type BrandTone = 'Friendly' | 'Professional' | 'Bold' | 'Witty' | 'Bold & Friendly';

export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  theme: ThemeMode;
  cursorContrailEnabled: boolean;
}

export type RefineMode = 'shorter' | 'persuasive' | 'luxury' | 'spanish';

export type ToolId =
  | 'social'
  | 'review'
  | 'followup'
  | 'ads'
  | 'sop'
  | 'prompt'
  | 'studio'
  | 'invoice'
  | 'pricing'
  | 'vault';

export interface BusinessProfile {
  businessName: string;
  industry: string;
  location: string;
  servicesAndPricing: string;
  brandTone: BrandTone;
}

export interface MultiBrandState {
  profiles: BusinessProfile[];
  activeIndex: number;
}

export type VaultCategory =
  | 'Social Media'
  | 'Review Replies'
  | 'Lead Follow-Up'
  | 'Ads & Offers'
  | 'Staff SOPs'
  | 'AI Prompts'
  | 'Pricing & Profit';

export interface SavedVaultItem {
  id: string;
  category: VaultCategory;
  title: string;
  subtitle: string;
  content: string;
  createdAt: string;
  businessName: string;
}

// Tool 1A: Video-to-Viral Reels & Social Engine
export interface VideoReelsResult {
  videoObservations: string;
  onScreenHooks: string[];
  captions: Array<{
    style: string;
    caption: string;
  }>;
  hashtags: string[];
  suggestedCta: string;
}

// Tool 1B: Social Media & Content Calendar
export interface SocialPost {
  day: number;
  theme: string;
  format: string;
  reelHook: string;
  caption: string;
  hashtags: string[];
  localPromoIdea: string;
}

export interface SocialEngineResult {
  strategySummary: string;
  posts: SocialPost[];
}

// Tool 2: Customer Review Responder
export interface ReviewResponseOption {
  style: string;
  label: string;
  body: string;
  seoKeywordsUsed: string[];
}

export interface ReviewResponderResult {
  sentimentSummary: string;
  responses: ReviewResponseOption[];
}

// Tool 3: Follow-Up & Sales Outreach Writer
export interface FollowUpTouchpoint {
  timing: string;
  channel: string;
  subject: string;
  message: string;
  goal: string;
}

export interface LeadFollowUpResult {
  sequenceTitle: string;
  strategyNote: string;
  touchpoints: FollowUpTouchpoint[];
}

// Tool 4: Local Promo & QR Code Campaign Builder
export interface LocalPromoResult {
  socialAd: {
    headline: string;
    body: string;
    cta: string;
  };
  vipBlast: {
    subject: string;
    message: string;
  };
  windowSignHook: string;
}

// Tool 5: Team SOP & Checklist Generator
export interface SopChecklistStep {
  stepNumber: number;
  action: string;
  detail: string;
  verifyCriteria: string;
}

export interface SopScript {
  situation: string;
  scriptText: string;
}

export interface StaffSopResult {
  title: string;
  purpose: string;
  roleOwner: string;
  estimatedTime: string;
  checklist: SopChecklistStep[];
  scripts: SopScript[];
  qualityStandards: string[];
}

// Tool 6: Master AI Prompt Builder
export interface PromptArchitectResult {
  promptTitle: string;
  targetModel: string;
  whyItWorks: string;
  masterPrompt: string;
  usageTips: string[];
}

// Tool 7: Promo Flyer & Social Graphic Studio AI Copy
export interface FlyerCopyResult {
  badgeText: string;
  headline: string;
  subheadline: string;
  bullets: string[];
  ctaText: string;
}

// Tool 9: Smart Pricing & Profit Strategist
export interface PricingTier {
  tierLabel: string;
  packageName: string;
  price: string;
  tagline: string;
  features: string[];
  marginNote: string;
}

export interface PricingStrategyResult {
  strategyOverview: string;
  threeTierMenu: PricingTier[];
  charmAndAnchorPricing: {
    recommendedCharmPrice: string;
    anchorStrategy: string;
    whyItWorks: string;
  };
  upsellIdeas: Array<{
    name: string;
    suggestedPrice: string;
    pitchLine: string;
  }>;
  priceExplanationScript: string;
}

