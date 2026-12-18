import { useEffect, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import type { BrandTone, BusinessProfile } from '../types';
import { BRAND_TONES } from '../presets';

interface BusinessProfileBarProps {
  profiles: BusinessProfile[];
  activeIndex: number;
  isPro: boolean;
  defaultOpen?: boolean;
  openSignal?: number;
  onSelectBrand: (index: number) => void;
  onUpdateActiveProfile: (updated: BusinessProfile) => void;
  onRequireUpgrade: () => void;
}

export function BusinessProfileBar({
  profiles,
  activeIndex,
  isPro,
  defaultOpen = false,
  openSignal = 0,
  onSelectBrand,
  onUpdateActiveProfile,
  onRequireUpgrade,
}: BusinessProfileBarProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [savedNotice, setSavedNotice] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const activeProfile = profiles[activeIndex] ?? profiles[0];

  useEffect(() => {
    if (openSignal > 0) {
      setIsOpen(true);
      sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        nameInputRef.current?.focus();
      }, 150);
    }
  }, [openSignal]);

  const handleFieldChange = <K extends keyof BusinessProfile>(
    key: K,
    value: BusinessProfile[K]
  ) => {
    onUpdateActiveProfile({ ...activeProfile, [key]: value });
  };

  const handleManualSave = () => {
    onUpdateActiveProfile({ ...activeProfile });
    setSavedNotice(true);
    if (
      activeProfile.businessName.trim() &&
      activeProfile.industry.trim() &&
      activeProfile.location.trim()
    ) {
      setIsOpen(false);
    }
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <section
      ref={sectionRef}
      aria-label="My Business Setup"
      className="glass-card rounded-xl transition-all duration-200 ease-out"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
              <span>My Business Setup</span>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                · Brand {activeIndex + 1} of {profiles.length}
              </span>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  <Check className="w-3.5 h-3.5" />
                  Saved
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 truncate max-w-[76vw] sm:max-w-2xl tracking-wide">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {activeProfile.businessName.trim() || 'Business Name Not Set'}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{activeProfile.industry.trim() || 'Industry / Specialty Not Set'}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{activeProfile.location.trim() || 'City / Location Not Set'}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span>{activeProfile.brandTone} voice</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Multi-Brand Profile Switcher */}
          <div
            role="tablist"
            aria-label="Business profile slots"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg max-w-full overflow-x-auto"
          >
            {profiles.map((slot, idx) => {
              const locked = idx > 0 && !isPro;
              const active = idx === activeIndex;
              const shortTitle = slot.businessName?.trim()
                ? slot.businessName.split(' ').slice(0, 2).join(' ')
                : `Brand ${idx + 1}`;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (locked) {
                      onRequireUpgrade();
                      return;
                    }
                    onSelectBrand(idx);
                  }}
                  title={
                    locked
                      ? 'BizPilot Plus unlocks up to 3 separate business profiles'
                      : `Switch to ${slot.businessName || `Brand ${idx + 1}`}`
                  }
                  className={`inline-flex items-center gap-1 px-2.5 min-h-[44px] sm:min-h-[32px] text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-emerald-500 text-slate-950 font-semibold shadow-xs'
                      : locked
                        ? 'text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3" />}
                  <span>
                    {idx === 0 ? shortTitle : `Brand ${idx + 1}`}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isOpen ? 'Collapse Setup' : 'Edit Business Setup'}</span>
            {isOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-slate-200 dark:border-slate-800/80 px-5 py-5 space-y-5 animate-enter">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Your details lock every AI tool strictly to your exact business, niche, and city.{' '}
              {isPro
                ? 'Switch between up to 3 separate brands anytime using the tabs above.'
                : 'Upgrade to BizPilot Plus to manage up to 3 separate business profiles.'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="biz-name"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Business Name *
              </label>
              <input
                ref={nameInputRef}
                id="biz-name"
                type="text"
                value={activeProfile.businessName}
                onChange={(e) => handleFieldChange('businessName', e.target.value)}
                placeholder="Enter your exact Business Name"
                className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
              />
            </div>

            <div>
              <label
                htmlFor="biz-industry"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                What Your Business Does *
              </label>
              <input
                id="biz-industry"
                type="text"
                value={activeProfile.industry}
                onChange={(e) => handleFieldChange('industry', e.target.value)}
                placeholder="Your exact industry, niche & specialty"
                className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
              />
            </div>

            <div>
              <label
                htmlFor="biz-location"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                City / Service Area *
              </label>
              <input
                id="biz-location"
                type="text"
                value={activeProfile.location}
                onChange={(e) => handleFieldChange('location', e.target.value)}
                placeholder="Enter your City, State or Service Area"
                className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 transition-all duration-200 ease-out"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <label
                htmlFor="biz-services"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Main Products, Services &amp; Pricing
              </label>
              <textarea
                id="biz-services"
                rows={2}
                value={activeProfile.servicesAndPricing}
                onChange={(e) => handleFieldChange('servicesAndPricing', e.target.value)}
                placeholder="List your key products/services and prices, separated by commas (used across ads, flyers & invoices)"
                className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-500 resize-y transition-all duration-200 ease-out"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Brand Voice
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                {BRAND_TONES.map((tone) => {
                  const active = activeProfile.brandTone === tone.value;
                  return (
                    <button
                      key={tone.value}
                      type="button"
                      title={tone.hint}
                      onClick={() => handleFieldChange('brandTone', tone.value as BrandTone)}
                      className={`px-3 min-h-[44px] sm:min-h-[34px] text-xs font-medium rounded-md transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-emerald-500 text-slate-950 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800/70'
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
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Save Brand {activeIndex + 1} Setup
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
