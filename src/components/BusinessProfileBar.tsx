import { useState } from 'react';
import { ChevronDown, ChevronUp, Check, Building2 } from 'lucide-react';
import type { BrandTone, BusinessProfile } from '../types';
import { BRAND_TONES, INDUSTRY_PRESETS } from '../presets';

interface BusinessProfileBarProps {
  profile: BusinessProfile;
  defaultOpen?: boolean;
  onChange: (updated: BusinessProfile) => void;
}

export function BusinessProfileBar({
  profile,
  defaultOpen = false,
  onChange,
}: BusinessProfileBarProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleFieldChange = <K extends keyof BusinessProfile>(
    key: K,
    value: BusinessProfile[K]
  ) => {
    onChange({ ...profile, [key]: value });
  };

  const handleApplyPreset = (presetProfile: BusinessProfile) => {
    onChange(presetProfile);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleManualSave = () => {
    onChange({ ...profile });
    setSavedNotice(true);
    setIsOpen(false);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <section
      aria-label="My Business Setup"
      className="glass-card rounded-xl transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-50">
              <span>My Business Setup</span>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 truncate max-w-2xl tracking-wide">
              <span className="font-medium text-slate-200">
                {profile.businessName || 'Your Business Name'}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{profile.industry || 'What your business does'}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{profile.location || 'City / Location'}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{profile.brandTone} voice</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isOpen ? 'Collapse Setup' : 'Edit Business Setup'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {isOpen && (
        <div className="border-t border-slate-800/80 px-5 py-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-300">
              Save once, personalize every tool. Every caption, email, review reply, and SOP automatically adapts to your business.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-400 mr-1">Try an example:</span>
              {INDUSTRY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset.profile)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-300 bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-300 border border-slate-700/70 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="biz-name"
                className="block text-xs font-semibold text-slate-200 mb-1.5"
              >
                Business Name
              </label>
              <input
                id="biz-name"
                type="text"
                value={profile.businessName}
                onChange={(e) => handleFieldChange('businessName', e.target.value)}
                placeholder="e.g., Summit Coffee Co., Apex Roofing, or Urban Fitness Studio"
                className="w-full px-3 py-2 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
              />
            </div>

            <div>
              <label
                htmlFor="biz-industry"
                className="block text-xs font-semibold text-slate-200 mb-1.5"
              >
                What Your Business Does
              </label>
              <input
                id="biz-industry"
                type="text"
                value={profile.industry}
                onChange={(e) => handleFieldChange('industry', e.target.value)}
                placeholder="e.g., Specialty coffee shop, roofing contractor, or ecommerce brand"
                className="w-full px-3 py-2 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
              />
            </div>

            <div>
              <label
                htmlFor="biz-location"
                className="block text-xs font-semibold text-slate-200 mb-1.5"
              >
                City / Location
              </label>
              <input
                id="biz-location"
                type="text"
                value={profile.location}
                onChange={(e) => handleFieldChange('location', e.target.value)}
                placeholder="e.g., Denver, CO or Nationwide Online"
                className="w-full px-3 py-2 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label
                htmlFor="biz-services"
                className="block text-xs font-semibold text-slate-200 mb-1.5"
              >
                Main Products or Services
              </label>
              <textarea
                id="biz-services"
                rows={2}
                value={profile.servicesAndPricing}
                onChange={(e) => handleFieldChange('servicesAndPricing', e.target.value)}
                placeholder="e.g., Signature Pour-Over ($6), Whole Bean Bags ($18), Office Catering ($160+)"
                className="w-full px-3 py-2 text-sm text-slate-100 bg-[#040b18]/80 border border-slate-700/80 rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/25 focus:border-emerald-400 resize-y"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-200 mb-1.5">
                Brand Voice
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#040b18]/80 border border-slate-800 rounded-lg">
                {BRAND_TONES.map((tone) => {
                  const active = profile.brandTone === tone.value;
                  return (
                    <button
                      key={tone.value}
                      type="button"
                      title={tone.hint}
                      onClick={() => handleFieldChange('brandTone', tone.value as BrandTone)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      {tone.value}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={handleManualSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save Business Setup
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
