export type BrandTone = 'Friendly' | 'Professional' | 'Bold' | 'Witty';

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
  | 'AI Prompts';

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

// Tool 4: Ad, Flyer & Website Copywriter
export interface MetaAdVariation {
  angle: string;
  primaryText: string;
  headline: string;
  callToAction: string;
}

export interface LandingHeadline {
  headline: string;
  subheadline: string;
  proofLine: string;
}

export interface SeasonalOffer {
  offerName: string;
  hook: string;
  terms: string;
  urgencyLine: string;
}

export interface AdOfferResult {
  angleSummary: string;
  metaAds: MetaAdVariation[];
  landingHeadlines: LandingHeadline[];
  seasonalOffers: SeasonalOffer[];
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

