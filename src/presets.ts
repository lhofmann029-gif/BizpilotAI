import type { BrandTone, BusinessProfile } from './types';

export const EMPTY_PROFILE: BusinessProfile = {
  businessName: '',
  industry: '',
  location: '',
  servicesAndPricing: '',
  brandTone: 'Friendly',
};

export const BRAND_TONES: { value: BrandTone; hint: string }[] = [
  { value: 'Friendly', hint: 'Warm, approachable, conversational' },
  { value: 'Professional', hint: 'Polished, trustworthy, clear' },
  { value: 'Bold', hint: 'Confident, punchy, direct' },
  { value: 'Witty', hint: 'Clever, playful, memorable' },
];
