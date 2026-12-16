import { useState } from 'react';
import { ChevronDown, ChevronUp, Check, Building2 } from 'lucide-react';
import type { BrandTone, BusinessProfile } from '../types';
import { BRAND_TONES, INDUSTRY_OPTIONS, INDUSTRY_PRESETS } from '../presets';

interface BusinessProfileBarProps {
  profile: BusinessProfile;
  onChange: (updated: BusinessProfile) => void;
}

export function BusinessProfileBar({ profile, onChange }: BusinessProfileBarProps) {
  const [isOpen, setIsOpen] = useState(false);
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
    setSavedNotice(true);
    setIsOpen(false);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <section
      aria-label="My Business Profile"
      className="bg-white border border-slate-200 rounded-xl transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <span>My Business Profile</span>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate max-w-2xl">
              <span className="font-medium text-slate-700">
                {profile.businessName || 'Untitled Business'}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{profile.industry || 'Industry not set'}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{profile.location || 'Location not set'}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{profile.brandTone} tone</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isOpen ? 'Collapse Profile' : 'Edit Business Profile'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {isOpen && (
        <div className="border-t border-slate-200 px-5 py-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600">
              Save once, use everywhere. Every tool automatically pulls from these details.
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-500 mr-1">Quick-fill example:</span>
              {INDUSTRY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset.profile)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Business Name
              </label>
              <input
                id="biz-name"
                type="text"
                value={profile.businessName}
                onChange={(e) => handleFieldChange('businessName', e.target.value)}
                placeholder="e.g. Lumina MedSpa"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="biz-industry"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Industry / Niche
              </label>
              <select
                id="biz-industry"
                value={
                  INDUSTRY_OPTIONS.includes(profile.industry)
                    ? profile.industry
                    : 'Other Local Business'
                }
                onChange={(e) => handleFieldChange('industry', e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              >
                {INDUSTRY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="biz-location"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                City / Location
              </label>
              <input
                id="biz-location"
                type="text"
                value={profile.location}
                onChange={(e) => handleFieldChange('location', e.target.value)}
                placeholder="e.g. Austin, TX"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label
                htmlFor="biz-services"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Core Services & Pricing
              </label>
              <textarea
                id="biz-services"
                rows={2}
                value={profile.servicesAndPricing}
                onChange={(e) => handleFieldChange('servicesAndPricing', e.target.value)}
                placeholder="List your top 3–5 services and starting prices..."
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Brand Tone
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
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
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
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
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save & Apply Everywhere
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
