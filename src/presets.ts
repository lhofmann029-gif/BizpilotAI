import type { BrandTone, BusinessProfile, VideoReelsResult } from './types';

export const EMPTY_PROFILE: BusinessProfile = {
  businessName: '',
  industry: '',
  location: '',
  servicesAndPricing: '',
  brandTone: 'Friendly',
};

export const SAMPLE_PROFILE: BusinessProfile = {
  businessName: 'Apex Auto Detailing',
  industry: 'Mobile Auto Detailing & Ceramic Coating',
  location: 'Austin, TX',
  servicesAndPricing: 'Full Interior/Exterior Detail $180, Ceramic Coating $650',
  brandTone: 'Bold & Friendly',
};

export const SAMPLE_VIDEO_REELS_RESULT: VideoReelsResult = {
  videoObservations:
    'High-contrast foam cannon rinse transitioning into a mirror-gloss black SUV hood peel under Austin sunlight. Fast 2-second cuts keep watch time high, and the ceramic hydrophobic bead test delivers the strongest scroll-stopping payoff at the 0:06 mark.',
  onScreenHooks: [
    'POV: Austin dust ruined your ride — watch this $180 reset.',
    'Stop paying $40 for drive-thru washes that scratch your paint.',
    '6 months of ceramic gloss in one driveway visit. Wait for the water test.',
    'We detailed this daily driver right outside the owner’s office in Austin.',
    'The difference between a quick wash and real paint protection.',
  ],
  captions: [
    {
      style: 'Bold Before/After Story',
      caption:
        'This SUV hadn’t seen a real deep clean in 14 months—coffee rings, dog hair, and Texas road film everywhere.\n\nWe pulled right into the driveway in South Austin and knocked out a Full Interior/Exterior Detail ($180) so it looked showroom-ready before the school pickup line.',
    },
    {
      style: 'Quick Tip + Authority',
      caption:
        'Automatic brushes leave swirl marks every single trip. Our mobile ceramic coating ($650) locks in a hydrophobic glass shield right at your home or office—so dirt slides right off with a quick rinse.',
    },
    {
      style: 'Direct Local Offer',
      caption:
        'Austin drivers: skip the waiting room this weekend. Our mobile van brings purified water, power, and pro-grade gear straight to your driveway.\n\nFull Detail: $180 · Ceramic Coating: $650. Only 4 mobile slots left this week.',
    },
  ],
  hashtags: [
    '#AustinAutoDetailing',
    '#AustinTX',
    '#MobileDetailingAustin',
    '#CeramicCoatingATX',
    '#CarDetailTransformation',
    '#SouthCongressAustin',
    '#CleanCarClub',
    '#DrivewayDetail',
  ],
  suggestedCta:
    'Comment "SHINE" or tap our bio link to lock in your Austin driveway slot this week ($180 Full Detail / $650 Ceramic Coating).',
};

export const BRAND_TONES: { value: BrandTone; hint: string }[] = [
  { value: 'Bold & Friendly', hint: 'Confident, upbeat, approachable' },
  { value: 'Friendly', hint: 'Warm, approachable, conversational' },
  { value: 'Professional', hint: 'Polished, trustworthy, clear' },
  { value: 'Bold', hint: 'Confident, punchy, direct' },
  { value: 'Witty', hint: 'Clever, playful, memorable' },
];
