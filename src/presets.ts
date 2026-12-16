import type { BrandTone, BusinessProfile } from './types';

export const DEFAULT_PROFILE: BusinessProfile = {
  businessName: 'Lumina MedSpa & Aesthetics',
  industry: 'Med-Spa',
  location: 'Austin, TX',
  servicesAndPricing:
    'Signature HydraFacial ($195), Wrinkle Relaxers ($12/unit), Laser Hair Removal Packages (from $450), Microneedling ($325)',
  brandTone: 'Luxury',
};

export const INDUSTRY_OPTIONS = [
  'Hair Salon / Barber',
  'Med-Spa',
  'Home Contractor / Trades',
  'Dental Practice',
  'Real Estate / Realtor',
  'Local Retail Shop',
  'Fitness / Pilates Studio',
  'Auto Detailing & Repair',
  'Restaurant / Café',
  'Other Local Business',
];

export const BRAND_TONES: { value: BrandTone; hint: string }[] = [
  { value: 'Friendly', hint: 'Warm, neighborly, conversational' },
  { value: 'Luxury', hint: 'Refined, elevated, concierge-level' },
  { value: 'Direct', hint: 'Clear, no-fluff, results-focused' },
  { value: 'Urgent', hint: 'Action-driven, time-sensitive' },
];

export const INDUSTRY_PRESETS: { label: string; profile: BusinessProfile }[] = [
  {
    label: 'Med-Spa',
    profile: DEFAULT_PROFILE,
  },
  {
    label: 'Salon',
    profile: {
      businessName: 'Atelier Noir Hair Studio',
      industry: 'Hair Salon / Barber',
      location: 'Nashville, TN',
      servicesAndPricing:
        'Custom Balayage ($240+), Precision Haircut & Blowout ($85), Keratin Smoothing ($290), Gloss Refresh ($75)',
      brandTone: 'Friendly',
    },
  },
  {
    label: 'Contractor',
    profile: {
      businessName: 'Summit Ridge Roofing & Remodeling',
      industry: 'Home Contractor / Trades',
      location: 'Denver, CO',
      servicesAndPricing:
        'Free Roof Inspections ($0), Architectural Shingle Replacement (from $8,500), Kitchen & Bath Remodels ($18k+), Emergency Storm Repair',
      brandTone: 'Direct',
    },
  },
  {
    label: 'Dentist',
    profile: {
      businessName: 'Oakwood Family & Cosmetic Dental',
      industry: 'Dental Practice',
      location: 'Charlotte, NC',
      servicesAndPricing:
        'New Patient Exam & X-Rays ($99), In-Office Whitening ($349), Clear Aligners ($3,800), Porcelain Veneers ($1,250/tooth)',
      brandTone: 'Friendly',
    },
  },
  {
    label: 'Realtor',
    profile: {
      businessName: 'Claire Bennett Group · Residential Real Estate',
      industry: 'Real Estate / Realtor',
      location: 'Scottsdale, AZ',
      servicesAndPricing:
        'Complimentary Home Valuation, Full-Service Seller Representation, Relocation Buyer Concierge, Off-Market Listing Alerts',
      brandTone: 'Luxury',
    },
  },
  {
    label: 'Local Shop',
    profile: {
      businessName: 'Hearth & Pine Home Goods',
      industry: 'Local Retail Shop',
      location: 'Portland, ME',
      servicesAndPricing:
        'Small-Batch Soy Candles ($28), Custom Gift Baskets ($65–$150), Handwoven Throws ($95), Private Shopping Nights',
      brandTone: 'Friendly',
    },
  },
];
