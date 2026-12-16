import type { BrandTone, BusinessProfile } from './types';

export const DEFAULT_PROFILE: BusinessProfile = {
  businessName: 'Summit Coffee Co.',
  industry: 'Specialty Coffee Roaster & Neighborhood Café',
  location: 'Denver, CO',
  servicesAndPricing:
    'Signature Pour-Over ($6), Seasonal Cold Brew Flights ($9), Whole Bean Bags ($18), Office & Event Coffee Catering ($160+)',
  brandTone: 'Friendly',
};

export const BRAND_TONES: { value: BrandTone; hint: string }[] = [
  { value: 'Friendly', hint: 'Warm, approachable, conversational' },
  { value: 'Professional', hint: 'Polished, trustworthy, clear' },
  { value: 'Bold', hint: 'Confident, punchy, direct' },
  { value: 'Witty', hint: 'Clever, playful, memorable' },
];

export const INDUSTRY_PRESETS: { label: string; profile: BusinessProfile }[] = [
  {
    label: 'Coffee Shop',
    profile: DEFAULT_PROFILE,
  },
  {
    label: 'Contractor',
    profile: {
      businessName: 'Apex Roofing & Exteriors',
      industry: 'Residential Roofing, Siding & Storm Repair',
      location: 'Kansas City, MO',
      servicesAndPricing:
        'Complimentary Roof Inspection ($0), Architectural Shingle Replacement (from $8,500), Gutter & Siding Upgrades, Emergency Leak Repair',
      brandTone: 'Bold',
    },
  },
  {
    label: 'Fitness Studio',
    profile: {
      businessName: 'Urban Fitness Studio',
      industry: 'Small-Group Strength & Conditioning Gym',
      location: 'Chicago, IL',
      servicesAndPricing:
        '14-Day Intro Pass ($29), Unlimited Group Membership ($159/mo), 1-on-1 Personal Coaching ($85/session), Nutrition Kickstart',
      brandTone: 'Bold',
    },
  },
  {
    label: 'Local Shop',
    profile: {
      businessName: 'Harbor Goods & Mercantile',
      industry: 'Independent Home Goods, Apparel & Gift Shop',
      location: 'Portland, ME',
      servicesAndPricing:
        'Small-Batch Soy Candles ($28), Curated Gift Boxes ($65–$145), Local Maker Apparel ($42), Custom Corporate Gifting',
      brandTone: 'Witty',
    },
  },
  {
    label: 'Restaurant',
    profile: {
      businessName: 'Northside Wood-Fired Kitchen',
      industry: 'Neighborhood Bistro & Craft Pizza Restaurant',
      location: 'Austin, TX',
      servicesAndPricing:
        'Artisan Wood-Fired Pizzas ($18–$24), Weekday Lunch Combos ($15), Family Takeout Packs ($48), Private Patio Dining',
      brandTone: 'Friendly',
    },
  },
  {
    label: 'Agency',
    profile: {
      businessName: 'BrightPath Digital Studio',
      industry: 'Web Design & Local SEO Agency for Small Businesses',
      location: 'Remote / Nationwide',
      servicesAndPricing:
        'Conversion Website Redesign ($2,800), Monthly Local SEO Retainer ($750/mo), Brand Refresh Sprint ($1,200)',
      brandTone: 'Professional',
    },
  },
];
