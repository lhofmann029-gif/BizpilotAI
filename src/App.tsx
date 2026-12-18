// ============================================================================
// BIZPILOT AI — STRIPE BILLING & BIZPILOT PLUS UNLOCK CONFIGURATION
// Live Stripe Payment Link URL (configured to redirect back with ?paid=true).
// ============================================================================
export const STRIPE_PAYMENT_LINK = 'https://buy.stripe.com/eVqbJ0dvM2DJd176LlfUQ00';
export const PRO_ACCESS_CODE = '4261';

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Bookmark,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Image as ImageIcon,
  Lock,
  Menu,
  MessageSquareQuote,
  QrCode,
  Send,
  Settings,
  Sparkles,
  Terminal,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  BusinessProfile,
  MultiBrandState,
  SavedVaultItem,
  ToolId,
  VaultCategory,
} from './types';
import { EMPTY_PROFILE } from './presets';
import {
  buildFullBackupObject,
  readStorageJson,
  SAVED_EVENT_NAME,
  STORAGE_KEYS,
  writeStorageJson,
  writeStorageString,
  type BizPilotBackupPayload,
} from './utils/storage';
import { BrandLogo } from './components/BrandLogo';
import { CursorAuroraCanvas } from './components/CursorAuroraCanvas';
import { BusinessProfileBar } from './components/BusinessProfileBar';
import { SavedVault } from './components/SavedVault';
import { SettingsModal } from './components/SettingsModal';
import { StripeModal } from './components/StripeModal';
import { SocialEngineTool } from './components/tools/SocialEngineTool';
import { ReviewResponderTool } from './components/tools/ReviewResponderTool';
import { LeadFollowUpTool } from './components/tools/LeadFollowUpTool';
import { LocalPromoQrTool } from './components/tools/LocalPromoQrTool';
import { StaffSopTool } from './components/tools/StaffSopTool';
import { PromptArchitectTool } from './components/tools/PromptArchitectTool';
import { PromoStudioTool } from './components/tools/PromoStudioTool';
import { InvoiceGeneratorTool } from './components/tools/InvoiceGeneratorTool';
import { PricingStrategistTool } from './components/tools/PricingStrategistTool';

const MONTHLY_FREE_CREDITS = 5;

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  cursorContrailEnabled: true,
};

function getCurrentYearMonth(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

interface NavToolItem {
  id: ToolId;
  label: string;
  shortLabel: string;
  description: string;
  plusOnly?: boolean;
  icon: typeof CalendarDays;
}

const TOOL_NAV_ITEMS: NavToolItem[] = [
  {
    id: 'social',
    label: 'Video-to-Viral Reels Engine',
    shortLabel: 'Reels & Social',
    description: 'Video hooks, captions & calendars',
    icon: CalendarDays,
  },
  {
    id: 'review',
    label: 'Customer Review Responder',
    shortLabel: 'Review Responder',
    description: 'Short, Warm & SEO replies',
    icon: MessageSquareQuote,
  },
  {
    id: 'followup',
    label: 'Follow-Up & Sales Writer',
    shortLabel: 'Follow-Up & Sales',
    description: 'Emails, texts & DMs for leads',
    icon: Send,
  },
  {
    id: 'ads',
    label: 'Local Promo & QR Builder',
    shortLabel: 'Promo & QR',
    description: 'Promo copy + live QR codes',
    icon: QrCode,
  },
  {
    id: 'sop',
    label: 'Team SOP & Checklists',
    shortLabel: 'Team SOPs',
    description: 'Checklists & staff training guides',
    icon: ClipboardCheck,
  },
  {
    id: 'prompt',
    label: 'Master AI Prompt Builder',
    shortLabel: 'Prompt Builder',
    description: 'Claude, ChatGPT & Gemini prompts',
    icon: Terminal,
  },
  {
    id: 'pricing',
    label: 'Pricing & Profit Strategist',
    shortLabel: 'Pricing & Profit',
    description: 'Margin calculator & 3-tier menus',
    icon: TrendingUp,
  },
  {
    id: 'studio',
    label: 'Promo Graphic Studio',
    shortLabel: 'Graphic Studio',
    description: '1-click PNG flyers & social ads',
    plusOnly: true,
    icon: ImageIcon,
  },
  {
    id: 'invoice',
    label: 'Quote & Invoice Generator',
    shortLabel: 'Quotes & Invoices',
    description: 'Printable PDF quotes & invoices',
    plusOnly: true,
    icon: FileText,
  },
];

function loadJsonFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function createEmptyBrandSlots(): MultiBrandState {
  return {
    profiles: [{ ...EMPTY_PROFILE }, { ...EMPTY_PROFILE }, { ...EMPTY_PROFILE }],
    activeIndex: 0,
  };
}

function loadInitialMultiBrands(): MultiBrandState {
  try {
    const rawMulti = localStorage.getItem(STORAGE_KEYS.multiBrands);
    if (rawMulti) {
      const parsed = JSON.parse(rawMulti) as MultiBrandState;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length >= 3) {
        return {
          profiles: parsed.profiles.slice(0, 3),
          activeIndex: Math.min(2, Math.max(0, parsed.activeIndex || 0)),
        };
      }
    }
    return createEmptyBrandSlots();
  } catch {
    return createEmptyBrandSlots();
  }
}

function loadInitialSettings(): AppSettings {
  const loaded = loadJsonFromStorage<Partial<AppSettings>>(
    STORAGE_KEYS.settings,
    DEFAULT_SETTINGS
  );
  return {
    theme: loaded.theme === 'light' ? 'light' : 'dark',
    cursorContrailEnabled:
      typeof loaded.cursorContrailEnabled === 'boolean'
        ? loaded.cursorContrailEnabled
        : true,
  };
}

function loadAndSyncMonthlyCredits(): number {
  const currentMonth = getCurrentYearMonth();
  try {
    const savedMonth = localStorage.getItem(STORAGE_KEYS.creditResetMonth);
    const savedCreditsRaw = localStorage.getItem(STORAGE_KEYS.creditsRemaining);

    if (savedMonth !== currentMonth || savedCreditsRaw === null) {
      localStorage.setItem(STORAGE_KEYS.creditResetMonth, currentMonth);
      localStorage.setItem(STORAGE_KEYS.creditsRemaining, String(MONTHLY_FREE_CREDITS));
      return MONTHLY_FREE_CREDITS;
    }

    const parsed = Number(savedCreditsRaw);
    if (Number.isNaN(parsed) || parsed < 0) {
      localStorage.setItem(STORAGE_KEYS.creditsRemaining, String(MONTHLY_FREE_CREDITS));
      return MONTHLY_FREE_CREDITS;
    }
    return Math.min(MONTHLY_FREE_CREDITS, Math.floor(parsed));
  } catch {
    return MONTHLY_FREE_CREDITS;
  }
}

const VALID_TOOL_IDS: ReadonlySet<ToolId> = new Set([
  'social',
  'review',
  'followup',
  'ads',
  'sop',
  'prompt',
  'studio',
  'invoice',
  'pricing',
  'vault',
]);

function loadInitialActiveTool(): ToolId {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.activeTool) as ToolId | null;
    if (raw && VALID_TOOL_IDS.has(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'social';
}

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>(() => loadInitialActiveTool());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftRevision, setDraftRevision] = useState(0);
  const [justSavedPulse, setJustSavedPulse] = useState(false);
  const isHydratedRef = useRef(false);

  const [settings, setSettings] = useState<AppSettings>(() => loadInitialSettings());

  // Apply Midnight Dark Mode vs Crisp Bright Mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.dataset.theme = settings.theme;
  }, [settings.theme]);

  // Sync canonical and OpenGraph URL dynamically for SPA routes
  useEffect(() => {
    const cleanUrl = `${window.location.origin}${window.location.pathname}`;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonical) canonical.href = cleanUrl;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = cleanUrl;
  }, []);

  const [isFirstVisitSetup] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.multiBrands) === null;
    } catch {
      return true;
    }
  });

  const [setupOpenSignal, setSetupOpenSignal] = useState(0);

  const [brandState, setBrandState] = useState<MultiBrandState>(() =>
    loadInitialMultiBrands()
  );

  const activeProfile = brandState.profiles[brandState.activeIndex] ?? brandState.profiles[0];
  const isSetupIncomplete =
    !String(activeProfile?.businessName || '').trim() ||
    !String(activeProfile?.industry || '').trim() ||
    !String(activeProfile?.location || '').trim();

  const [vaultItems, setVaultItems] = useState<SavedVaultItem[]>(() =>
    loadJsonFromStorage<SavedVaultItem[]>(STORAGE_KEYS.vault, [])
  );

  const [creditsRemaining, setCreditsRemaining] = useState<number>(() =>
    loadAndSyncMonthlyCredits()
  );

  const [isPro, setIsPro] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.isPro);
      if (raw === null) {
        localStorage.setItem(STORAGE_KEYS.isPro, 'false');
        return false;
      }
      return raw === 'true';
    } catch {
      return false;
    }
  });

  const [checkoutModal, setCheckoutModal] = useState<{
    open: boolean;
    reason: 'credits_exhausted' | 'plus_feature' | 'upgrade';
    featureLabel?: string;
  }>({ open: false, reason: 'upgrade' });

  const [unlockBannerVisible, setUnlockBannerVisible] = useState(false);

  // Automatic unlock if URL contains ?paid=true from Stripe redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('paid') === 'true') {
      setIsPro(true);
      localStorage.setItem(STORAGE_KEYS.isPro, JSON.stringify(true));
      setUnlockBannerVisible(true);
      params.delete('paid');
      const remainingQuery = params.toString();
      const nextUrl = `${window.location.pathname}${remainingQuery ? `?${remainingQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Listen for global save notifications from any tool or draft editor
  useEffect(() => {
    let pulseTimer: number | undefined;
    const handleSaved = () => {
      setJustSavedPulse(true);
      if (pulseTimer) window.clearTimeout(pulseTimer);
      pulseTimer = window.setTimeout(() => setJustSavedPulse(false), 1600);
    };
    window.addEventListener(SAVED_EVENT_NAME, handleSaved);
    return () => {
      window.removeEventListener(SAVED_EVENT_NAME, handleSaved);
      if (pulseTimer) window.clearTimeout(pulseTimer);
    };
  }, []);

  // Automatic localStorage sync across every persistent slice after hydration
  useEffect(() => {
    if (!isHydratedRef.current) {
      isHydratedRef.current = true;
      return;
    }
    writeStorageJson(STORAGE_KEYS.multiBrands, brandState, false);
    if (brandState.profiles[0]) {
      writeStorageJson(STORAGE_KEYS.profileLegacy, brandState.profiles[0], false);
    }
    writeStorageJson(STORAGE_KEYS.settings, settings, false);
    writeStorageJson(STORAGE_KEYS.vault, vaultItems, false);
    writeStorageString(STORAGE_KEYS.isPro, String(isPro), false);
    writeStorageString(STORAGE_KEYS.creditsRemaining, String(creditsRemaining), false);
    writeStorageString(STORAGE_KEYS.creditResetMonth, getCurrentYearMonth(), false);
    writeStorageString(STORAGE_KEYS.activeTool, activeTool, false);
  }, [brandState, settings, vaultItems, isPro, creditsRemaining, activeTool]);

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    writeStorageJson(STORAGE_KEYS.settings, next, true);
  };

  const handleSelectBrand = (index: number) => {
    const next: MultiBrandState = {
      ...brandState,
      activeIndex: index,
    };
    setBrandState(next);
    writeStorageJson(STORAGE_KEYS.multiBrands, next, true);
  };

  const handleUpdateActiveProfile = (updated: BusinessProfile) => {
    const nextProfiles = brandState.profiles.map((p, idx) =>
      idx === brandState.activeIndex ? updated : p
    );
    const next: MultiBrandState = {
      ...brandState,
      profiles: nextProfiles,
    };
    setBrandState(next);
    writeStorageJson(STORAGE_KEYS.multiBrands, next, true);
    if (brandState.activeIndex === 0) {
      writeStorageJson(STORAGE_KEYS.profileLegacy, updated, false);
    }
  };

  const handleSaveToVault = (item: {
    category: VaultCategory;
    title: string;
    subtitle: string;
    content: string;
  }): boolean => {
    const newItem: SavedVaultItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      category: item.category,
      title: item.title,
      subtitle: item.subtitle,
      content: item.content,
      createdAt: new Date().toISOString(),
      businessName: activeProfile.businessName || 'My Business',
    };
    const next = [newItem, ...vaultItems];
    setVaultItems(next);
    writeStorageJson(STORAGE_KEYS.vault, next, true);
    return true;
  };

  const handleDeleteVaultItem = (id: string) => {
    const next = vaultItems.filter((item) => item.id !== id);
    setVaultItems(next);
    writeStorageJson(STORAGE_KEYS.vault, next, true);
  };

  const handleClearVault = () => {
    setVaultItems([]);
    writeStorageJson(STORAGE_KEYS.vault, [], true);
  };

  const handleBeforeGenerate = (): boolean => {
    if (isPro) return true;

    const syncedCredits = loadAndSyncMonthlyCredits();
    if (syncedCredits !== creditsRemaining) {
      setCreditsRemaining(syncedCredits);
    }

    if (syncedCredits <= 0) {
      setCheckoutModal({ open: true, reason: 'credits_exhausted' });
      return false;
    }

    return true;
  };

  const handleGenerationSuccess = () => {
    if (isPro) return;
    const currentMonth = getCurrentYearMonth();
    const nextCredits = Math.max(0, creditsRemaining - 1);
    setCreditsRemaining(nextCredits);
    writeStorageString(STORAGE_KEYS.creditResetMonth, currentMonth, false);
    writeStorageString(STORAGE_KEYS.creditsRemaining, String(nextCredits), true);
  };

  const handleUnlockSuccess = () => {
    setIsPro(true);
    writeStorageString(STORAGE_KEYS.isPro, 'true', true);
    setCheckoutModal({ open: false, reason: 'upgrade' });
    setUnlockBannerVisible(true);
  };

  const handleDownloadBackup = () => {
    const backup = buildFullBackupObject({
      brandState,
      isPro,
      creditsRemaining,
      creditResetMonth:
        localStorage.getItem(STORAGE_KEYS.creditResetMonth) || getCurrentYearMonth(),
      settings,
      vaultItems,
      activeTool,
    });
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bizpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = (backup: BizPilotBackupPayload) => {
    const paddedProfiles: BusinessProfile[] = [
      backup.brandState.profiles[0] ?? { ...EMPTY_PROFILE },
      backup.brandState.profiles[1] ?? { ...EMPTY_PROFILE },
      backup.brandState.profiles[2] ?? { ...EMPTY_PROFILE },
    ];
    const nextBrands: MultiBrandState = {
      profiles: paddedProfiles,
      activeIndex: backup.brandState.activeIndex,
    };

    writeStorageJson(STORAGE_KEYS.multiBrands, nextBrands, false);
    writeStorageJson(STORAGE_KEYS.profileLegacy, paddedProfiles[0], false);
    writeStorageString(STORAGE_KEYS.isPro, String(backup.isPro), false);
    writeStorageString(STORAGE_KEYS.creditsRemaining, String(backup.creditsRemaining), false);
    writeStorageString(STORAGE_KEYS.creditResetMonth, backup.creditResetMonth, false);
    writeStorageJson(STORAGE_KEYS.settings, backup.settings, false);
    writeStorageJson(STORAGE_KEYS.vault, backup.vaultItems, false);

    if (backup.drafts?.flyer) {
      writeStorageJson(STORAGE_KEYS.draftFlyer, backup.drafts.flyer, false);
    }
    if (backup.drafts?.invoice) {
      writeStorageJson(STORAGE_KEYS.draftInvoice, backup.drafts.invoice, false);
    }
    if (backup.drafts?.promoQr) {
      writeStorageJson(STORAGE_KEYS.draftPromoQr, backup.drafts.promoQr, false);
    }
    if (backup.drafts?.pricing) {
      writeStorageJson(STORAGE_KEYS.draftPricing, backup.drafts.pricing, false);
    }

    setBrandState(nextBrands);
    setIsPro(backup.isPro);
    setCreditsRemaining(backup.creditsRemaining);
    setSettings(backup.settings);
    setVaultItems(backup.vaultItems);
    if (backup.activeTool && VALID_TOOL_IDS.has(backup.activeTool)) {
      setActiveTool(backup.activeTool);
      writeStorageString(STORAGE_KEYS.activeTool, backup.activeTool, false);
    }
    setDraftRevision((prev) => prev + 1);
    readStorageJson(STORAGE_KEYS.multiBrands, nextBrands);
    setJustSavedPulse(true);
    setTimeout(() => setJustSavedPulse(false), 1800);
  };

  const openPlusUpgradeModal = (featureLabel?: string) => {
    setCheckoutModal({
      open: true,
      reason: featureLabel ? 'plus_feature' : 'upgrade',
      featureLabel,
    });
  };

  const selectTool = (toolId: ToolId) => {
    setActiveTool(toolId);
    writeStorageString(STORAGE_KEYS.activeTool, toolId, false);
    setMobileMenuOpen(false);
  };

  const activeNavMeta =
    activeTool === 'vault'
      ? { label: 'Saved Vault', description: 'Bookmarked outputs & exports' }
      : TOOL_NAV_ITEMS.find((t) => t.id === activeTool) ?? TOOL_NAV_ITEMS[0];

  const coreTools = TOOL_NAV_ITEMS.filter((t) => !t.plusOnly);
  const plusTools = TOOL_NAV_ITEMS.filter((t) => t.plusOnly);

  return (
    <div className="relative min-h-screen text-slate-900 dark:text-slate-50 transition-colors duration-200 ease-out">
      {/* Interactive Liquid Cursor Contrail (adapts to Dark/Bright theme & toggleable in Settings) */}
      <CursorAuroraCanvas
        enabled={settings.cursorContrailEnabled}
        theme={settings.theme}
      />

      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-white/85 dark:bg-[#040b18]/80 backdrop-blur-md border-b border-slate-200 dark:border-emerald-500/15 px-3 sm:px-4 lg:px-6 py-2 min-h-16 flex items-center justify-between gap-2 sm:gap-4 transition-colors duration-200 ease-out no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle workspace navigation"
              className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center -ml-1 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-lg transition-all duration-200 ease-out cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                selectTool('social');
              }}
              className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 group min-h-[44px]"
            >
              <BrandLogo
                sizeClass="w-9 h-9 sm:w-10 sm:h-10"
                className="group-hover:shadow-[0_0_20px_rgba(52,211,153,0.45)] transition-all duration-200 ease-out"
              />
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
                BizPilot AI
              </span>
            </a>
          </div>

          <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300">
            {TOOL_NAV_ITEMS.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTool(item.id)}
                className={`whitespace-nowrap shrink-0 transition-all duration-200 ease-out cursor-pointer ${
                  activeTool === item.id
                    ? 'text-emerald-700 dark:text-emerald-300 underline underline-offset-8 decoration-emerald-500 dark:decoration-emerald-400 decoration-2 font-semibold'
                    : 'hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {item.shortLabel}
              </button>
            ))}
            <button
              type="button"
              onClick={() => selectTool('studio')}
              className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-all duration-200 ease-out cursor-pointer ${
                activeTool === 'studio'
                  ? 'text-emerald-700 dark:text-emerald-300 underline underline-offset-8 decoration-emerald-500 dark:decoration-emerald-400 decoration-2 font-semibold'
                  : 'hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <span>Graphic Studio</span>
              {!isPro && <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={() => selectTool('vault')}
              className={`whitespace-nowrap shrink-0 transition-all duration-200 ease-out cursor-pointer tabular-nums ${
                activeTool === 'vault'
                  ? 'text-emerald-700 dark:text-emerald-300 underline underline-offset-8 decoration-emerald-500 dark:decoration-emerald-400 decoration-2 font-semibold'
                  : 'hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              Saved Vault ({vaultItems.length})
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Subtle Saved Locally Indicator */}
            <span
              aria-live="polite"
              title="All changes auto-save to your browser storage"
              className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-all duration-300 ease-out whitespace-nowrap shrink-0 ${
                justSavedPulse
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/35'
                  : 'text-slate-500 dark:text-slate-400 bg-transparent border border-transparent'
              }`}
            >
              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
              <span>Saved locally</span>
            </span>

            {isPro ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[44px] sm:min-h-[36px] rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">BizPilot Plus Active (Unlimited)</span>
                <span className="sm:hidden">Plus</span>
              </div>
            ) : (
              <>
                <span className="hidden md:inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700/70 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 tabular-nums">
                  Free Plan: {creditsRemaining} / {MONTHLY_FREE_CREDITS} Monthly Credits Left
                </span>
                <button
                  type="button"
                  onClick={() => openPlusUpgradeModal()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Upgrade to BizPilot Plus — $10/month</span>
                  <span className="sm:hidden">Plus ($10)</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPlusUpgradeModal()}
                  className="hidden lg:inline-block text-xs text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Access Code
                </button>
              </>
            )}

            {/* Settings Gear Button */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open workspace settings"
              title="Settings (Theme, Cursor & Backup)"
              className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/70 transition-all duration-200 ease-out cursor-pointer shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
          {/* Desktop Sidebar Navigation */}
          <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 border-r border-slate-200 dark:border-emerald-500/15 bg-white/60 dark:bg-[#061124]/65 backdrop-blur-md px-4 py-6 justify-between transition-colors duration-200 ease-out no-print">
            <div className="space-y-6">
              <div>
                <p className="px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400/85 mb-2">
                  Core AI Tools
                </p>
                <nav aria-label="Primary tools" className="space-y-1">
                  {coreTools.map((item) => {
                    const Icon = item.icon;
                    const active = activeTool === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTool(item.id)}
                        className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-200 ease-out cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white border border-transparent'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{item.label}</div>
                          <div
                            className={`text-xs truncate ${
                              active
                                ? 'text-emerald-800 dark:text-emerald-200/80'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80">
                <p className="px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400/85 mb-2 flex items-center justify-between">
                  <span>BizPilot Plus Studio</span>
                  {!isPro && <Lock className="w-3 h-3" />}
                </p>
                <nav aria-label="Plus exclusive tools" className="space-y-1">
                  {plusTools.map((item) => {
                    const Icon = item.icon;
                    const active = activeTool === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTool(item.id)}
                        className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-200 ease-out cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white border border-transparent'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold truncate">{item.label}</span>
                            {!isPro && (
                              <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            )}
                          </div>
                          <div
                            className={`text-xs truncate ${
                              active
                                ? 'text-emerald-800 dark:text-emerald-200/80'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80">
                <p className="px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400/85 mb-2">
                  Library
                </p>
                <button
                  type="button"
                  onClick={() => selectTool('vault')}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-all duration-200 ease-out cursor-pointer ${
                    activeTool === 'vault'
                      ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3 text-sm font-semibold">
                    <Bookmark
                      className={`w-4 h-4 ${
                        activeTool === 'vault'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <span>Saved Vault</span>
                  </span>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      activeTool === 'vault'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {vaultItems.length}
                  </span>
                </button>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-200 dark:border-slate-800/80 px-3 space-y-3">
              {isPro ? (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    BizPilot Plus Active
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Unlimited AI credits, Promo Graphic Studio, Invoice Generator, 3 Brand Profiles &amp; 1-Click Refine unlocked.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Monthly Credits
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {creditsRemaining} / {MONTHLY_FREE_CREDITS} left
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300 ease-out"
                      style={{
                        width: `${Math.min(100, (creditsRemaining / MONTHLY_FREE_CREDITS) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Core tools get 5 credits/mo. Unlock unlimited + Studio &amp; Invoices with Plus.
                  </p>
                  <a
                    href={STRIPE_PAYMENT_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full text-center py-2 px-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out"
                  >
                    Upgrade to BizPilot Plus — $10/month
                  </a>
                  <button
                    type="button"
                    onClick={() => openPlusUpgradeModal()}
                    className="w-full text-center text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
                  >
                    Already subscribed? Enter Access Code
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* Mobile Drawer Navigation */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-40 lg:hidden flex no-print animate-enter">
              <div
                className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
              />
              <div className="relative w-72 max-w-[85vw] bg-white/95 dark:bg-[#061124]/95 backdrop-blur-md h-full border-r border-slate-200 dark:border-emerald-500/20 p-4 flex flex-col justify-between overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <BrandLogo sizeClass="w-9 h-9" />
                      <span className="font-display font-bold text-slate-900 dark:text-slate-50">
                        BizPilot AI
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMobileMenuOpen(false)}
                      aria-label="Close navigation menu"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <nav className="space-y-1">
                    {TOOL_NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active = activeTool === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTool(item.id)}
                          className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left text-sm font-semibold transition-all duration-200 ease-out ${
                            active
                              ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.plusOnly && !isPro && (
                            <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => selectTool('vault')}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg text-left text-sm font-semibold transition-all duration-200 ease-out ${
                        activeTool === 'vault'
                          ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Bookmark
                          className={`w-4 h-4 ${
                            activeTool === 'vault'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        />
                        <span>Saved Vault</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums">{vaultItems.length}</span>
                    </button>
                  </nav>
                </div>

                {!isPro && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      Free Plan:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-300">
                        {creditsRemaining} / {MONTHLY_FREE_CREDITS}
                      </strong>{' '}
                      Monthly Credits Left
                    </div>
                    <a
                      href={STRIPE_PAYMENT_LINK}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full text-center py-2.5 px-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg"
                    >
                      Upgrade to BizPilot Plus — $10/month
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        openPlusUpgradeModal();
                      }}
                      className="w-full text-center text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
                    >
                      Already subscribed? Enter Access Code
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Workspace Content */}
          <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* BizPilot Plus Unlocked Confirmation Banner */}
            {unlockBannerVisible && (
              <div className="glass-card rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 border-emerald-500/40 animate-enter no-print">
                <div className="flex items-center gap-2.5 text-sm text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    <strong className="text-slate-950 dark:text-white">
                      BizPilot Plus is active!
                    </strong>{' '}
                    Unlimited credits, Promo Graphic Studio, Invoice Generator, 3 Brand Profiles &amp; 1-Click Refine are now unlocked.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setUnlockBannerVisible(false)}
                  className="text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Primary Workspace Positioning Banner (Always renders single H1 for SEO & clarity) */}
            <section
              aria-labelledby="workspace-hero-heading"
              className={`glass-card rounded-2xl px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6 no-print animate-enter ${
                isPro ? 'py-5 lg:px-7' : 'py-6 sm:py-7 lg:px-8 lg:py-8'
              }`}
            >
              <div className="max-w-2xl space-y-2.5">
                <div className="flex items-center gap-3">
                  <BrandLogo sizeClass="w-9 h-9 sm:w-10 sm:h-10" />
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    BizPilot AI — All-in-One Local Business AI Command Center
                  </p>
                </div>
                <h1
                  id="workspace-hero-heading"
                  className={`font-bold tracking-tight leading-tight text-slate-900 dark:text-slate-50 text-balance ${
                    isPro ? 'text-xl sm:text-2xl' : 'text-xl sm:text-3xl'
                  }`}
                >
                  BizPilot AI — All-in-One AI Workspace for Small Business Owners
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isPro ? (
                    <>
                      Built specifically for independent local businesses at $10/month — analyze videos for Reels hooks, build 3-tier pricing menus, launch instant QR promos, and print 1-click PDF estimates without enterprise ERP bloat.
                    </>
                  ) : (
                    <>
                      Analyze videos for viral Reels hooks, build smart psychological pricing tiers, launch instant QR promos, and print 1-click PDF estimates — built for local businesses at $10/month, with{' '}
                      <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {creditsRemaining} / {MONTHLY_FREE_CREDITS}
                      </span>{' '}
                      free monthly AI credits included.
                    </>
                  )}
                </p>
              </div>

              {isPro ? (
                <div className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0 self-start lg:self-center">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>BizPilot Plus Active · Unlimited Credits</span>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0 w-full lg:w-auto">
                  <a
                    href={STRIPE_PAYMENT_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    Upgrade to BizPilot Plus — $10/month
                  </a>
                  <button
                    type="button"
                    onClick={() => openPlusUpgradeModal()}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center text-xs text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
                  >
                    Already subscribed? Enter Access Code
                  </button>
                </div>
              )}
            </section>

            {/* Mobile Quick Tool Selector Strip */}
            <nav
              aria-label="Mobile quick tool selector"
              className="lg:hidden flex items-center gap-2 overflow-x-auto pb-2 no-print"
            >
              {TOOL_NAV_ITEMS.map((item) => {
                const active = activeTool === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTool(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 min-h-[44px] text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-all duration-200 ease-out cursor-pointer ${
                      active
                        ? 'bg-emerald-400 text-slate-950 border-emerald-400 font-semibold'
                        : 'bg-white/85 dark:bg-slate-900/75 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80'
                    }`}
                  >
                    {item.plusOnly && !isPro && <Lock className="w-3 h-3 shrink-0" />}
                    <span>{item.shortLabel}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => selectTool('vault')}
                className={`px-3.5 min-h-[44px] text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-all duration-200 ease-out cursor-pointer tabular-nums ${
                  activeTool === 'vault'
                    ? 'bg-emerald-400 text-slate-950 border-emerald-400 font-semibold'
                    : 'bg-white/85 dark:bg-slate-900/75 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/80'
                }`}
              >
                Vault ({vaultItems.length})
              </button>
            </nav>

            {/* Business Setup Prompt Banner when Business Details are Blank */}
            {isSetupIncomplete && (
              <div className="glass-card rounded-xl px-4 sm:px-5 py-4 border-emerald-500/45 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-4 no-print animate-enter">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      Complete Your Business Setup First
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      Enter your exact Business Name, What You Do, Location, and Services below so every AI tool, flyer, and invoice is tailored 100% exclusively to your business.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSetupOpenSignal((prev) => prev + 1)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Enter Business Details</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Persistent Multi-Brand My Business Setup Panel */}
            <div className="no-print">
              <BusinessProfileBar
                profiles={brandState.profiles}
                activeIndex={brandState.activeIndex}
                isPro={isPro}
                defaultOpen={isFirstVisitSetup || isSetupIncomplete}
                openSignal={setupOpenSignal}
                onSelectBrand={handleSelectBrand}
                onUpdateActiveProfile={handleUpdateActiveProfile}
                onRequireUpgrade={() =>
                  openPlusUpgradeModal('Multi-Brand Profile Switcher (Up to 3 Brands)')
                }
              />
            </div>

            {/* Contextual Workspace Header */}
            <div className="flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400 px-1 no-print">
              <div>
                <span>Workspace</span>
                <span className="mx-1.5" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeNavMeta.label}
                </span>
              </div>
              {!isPro && (
                <span className="tabular-nums text-slate-600 dark:text-slate-300">
                  Free Plan: {creditsRemaining} / {MONTHLY_FREE_CREDITS} Monthly Credits Left
                </span>
              )}
            </div>

            {/* Active Tool Viewport */}
            {activeTool === 'social' && (
              <SocialEngineTool
                profile={activeProfile}
                isPro={isPro}
                onBeforeGenerate={handleBeforeGenerate}
                onGenerationSuccess={handleGenerationSuccess}
                onRequireUpgrade={openPlusUpgradeModal}
                onSaveToVault={handleSaveToVault}
              />
            )}

            {activeTool === 'review' && (
              <ReviewResponderTool
                profile={activeProfile}
                isPro={isPro}
                onBeforeGenerate={handleBeforeGenerate}
                onGenerationSuccess={handleGenerationSuccess}
                onRequireUpgrade={openPlusUpgradeModal}
                onSaveToVault={handleSaveToVault}
              />
            )}

            {activeTool === 'followup' && (
              <LeadFollowUpTool
                profile={activeProfile}
                isPro={isPro}
                onBeforeGenerate={handleBeforeGenerate}
                onGenerationSuccess={handleGenerationSuccess}
                onRequireUpgrade={openPlusUpgradeModal}
                onSaveToVault={handleSaveToVault}
              />
            )}

            {activeTool === 'ads' && (
              <LocalPromoQrTool
                profile={activeProfile}
                isPro={isPro}
                draftRevision={draftRevision}
                onBeforeGenerate={handleBeforeGenerate}
                onGenerationSuccess={handleGenerationSuccess}
                onRequireUpgrade={openPlusUpgradeModal}
                onSaveToVault={handleSaveToVault}
              />
            )}

            {activeTool === 'sop' && (
              <StaffSopTool
                profile={activeProfile}
                isPro={isPro}
                onBeforeGenerate={handleBeforeGenerate}
                onGenerationSuccess={handleGenerationSuccess}
                onRequireUpgrade={openPlusUpgradeModal}
                onSaveToVault={handleSaveToVault}
              />
            )}

            {activeTool === 'prompt' && (
              <PromptArchitectTool
                profile={activeProfile}
                isPro={isPro}
                onBeforeGenerate={handleBeforeGenerate}
                onGenerationSuccess={handleGenerationSuccess}
                onRequireUpgrade={openPlusUpgradeModal}
                onSaveToVault={handleSaveToVault}
              />
            )}

            {activeTool === 'studio' && (
              <PromoStudioTool
                profile={activeProfile}
                isPro={isPro}
                draftRevision={draftRevision}
                onRequireUpgrade={openPlusUpgradeModal}
              />
            )}

            {activeTool === 'invoice' && (
              <InvoiceGeneratorTool
                profile={activeProfile}
                isPro={isPro}
                draftRevision={draftRevision}
                onRequireUpgrade={openPlusUpgradeModal}
              />
            )}

            {activeTool === 'pricing' && (
              <PricingStrategistTool
                profile={activeProfile}
                isPro={isPro}
                draftRevision={draftRevision}
                onBeforeGenerate={handleBeforeGenerate}
                onGenerationSuccess={handleGenerationSuccess}
                onRequireUpgrade={openPlusUpgradeModal}
                onSaveToVault={handleSaveToVault}
              />
            )}

            {activeTool === 'vault' && (
              <SavedVault
                items={vaultItems}
                onDelete={handleDeleteVaultItem}
                onClearAll={handleClearVault}
                onNavigateTool={selectTool}
              />
            )}

            {/* Crawlable Brand Positioning & FAQ Overview */}
            <footer
              aria-labelledby="seo-overview-heading"
              className="pt-8 mt-4 border-t border-slate-200 dark:border-emerald-500/15 space-y-6 no-print"
            >
              <div className="space-y-3 max-w-3xl">
                <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-[#061226]/80 border border-slate-200 dark:border-emerald-500/25">
                  <BrandLogo sizeClass="w-8 h-8" />
                  <span className="font-display text-xs font-bold tracking-tight text-slate-900 dark:text-slate-50">
                    BizPilot AI
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    · Local Business AI Command Center
                  </span>
                </div>
                <h2
                  id="seo-overview-heading"
                  className="text-lg font-bold text-slate-900 dark:text-slate-50"
                >
                  Why Local Businesses Choose BizPilot AI
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Unlike complex enterprise ERP suites or standalone invoicing tools, BizPilot AI is built from the ground up as an everyday local business AI command center — combining short-form video analysis, psychological pricing strategy, instant QR promos, customer review SEO, and printable PDF estimates in one fast workspace for $10/month.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <article className="glass-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    What makes BizPilot AI different from generic ERP tools?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Zero corporate spreadsheets or steep setup fees. Save your exact Business Name, city, services, and tone once, and every AI tool locks 100% onto your local brand to help bring in customers today.
                  </p>
                </article>

                <article className="glass-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    Which small business AI tools are built in?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Upload clips to the Video-to-Viral Reels Engine, calculate margins and 3-tier Good/Better/Best menus in the Pricing Strategist, build Local Promo &amp; QR Code campaigns, reply to Google reviews, write follow-ups and SOPs, design flyers, and print PDF quotes.
                  </p>
                </article>

                <article className="glass-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    What is included Free vs. $10/month BizPilot Plus?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Start free with 5 monthly AI credits across all core tools plus unlimited use of the live Profit Margin Calculator and QR Code generator. BizPilot Plus ($10/mo) unlocks unlimited AI credits, 1-Click AI Refine, Promo Graphic Studio, Printable PDF Quotes &amp; Invoices, and 3 Brand Profiles.
                  </p>
                </article>

                <article className="glass-card rounded-xl p-5 space-y-1.5">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    Are my business details, flyers, and invoices saved?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Yes. Every profile update, saved vault item, flyer draft, pricing scenario, and estimate line item auto-saves continuously in your browser, with 1-click JSON backup export and restore anytime inside Settings.
                  </p>
                </article>
              </div>
            </footer>
          </main>
        </div>
      </div>

      {/* Settings Drawer / Modal (Theme Switcher + Liquid Cursor Contrail + Backup/Restore) */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onDownloadBackup={handleDownloadBackup}
        onRestoreBackup={handleRestoreBackup}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Stripe Checkout & BizPilot Plus Unlock Modal */}
      <StripeModal
        isOpen={checkoutModal.open}
        reason={checkoutModal.reason}
        featureLabel={checkoutModal.featureLabel}
        stripePaymentLink={STRIPE_PAYMENT_LINK}
        proAccessCode={PRO_ACCESS_CODE}
        onClose={() => setCheckoutModal({ open: false, reason: 'upgrade' })}
        onUnlockSuccess={handleUnlockSuccess}
      />
    </div>
  );
}
