// ============================================================================
// BIZPILOT AI — STRIPE BILLING & BIZPILOT PLUS UNLOCK CONFIGURATION
// Live Stripe Payment Link URL (configured to redirect back with ?paid=true).
// ============================================================================
export const STRIPE_PAYMENT_LINK = 'https://buy.stripe.com/00w8wO77o9270eld9JfUQ01';
const PRO_ACCESS_CODE = 'BIZPRO10';
const GUEST_PREVIEW_SESSION_KEY = 'bizpilot_guest_preview_v1';

import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Bookmark,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Cloud,
  FileText,
  Home,
  Image as ImageIcon,
  Lock,
  LogOut,
  Menu,
  MessageSquareQuote,
  QrCode,
  Send,
  Settings,
  Sparkles,
  Terminal,
  TrendingUp,
  User as UserIcon,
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
import { EMPTY_PROFILE, SAMPLE_PROFILE } from './presets';
import {
  buildFullBackupObject,
  loadAccountLocalSnapshot,
  readStorageJson,
  saveAccountLocalSnapshot,
  SAVED_EVENT_NAME,
  STORAGE_KEYS,
  writeStorageJson,
  writeStorageString,
  type BizPilotBackupPayload,
  type FlyerDraft,
  type InvoiceDraft,
  type PricingDraft,
  type PromoQrDraft,
} from './utils/storage';
import { auth, testConnection } from './utils/firebase';
import {
  clearAllVaultItemsInCloud,
  deleteVaultItemFromCloud,
  loadUserCloudState,
  saveUserCloudState,
  saveVaultItemToCloud,
  stripFlyerDraftForCloud,
  type CloudWorkspacePayload,
} from './utils/cloudSync';
import { BrandLogo } from './components/BrandLogo';
import { CursorAuroraCanvas } from './components/CursorAuroraCanvas';
import { BusinessProfileBar } from './components/BusinessProfileBar';
import { SavedVault } from './components/SavedVault';
import { SettingsModal } from './components/SettingsModal';
import { StripeModal } from './components/StripeModal';
import { AuthModal, type AuthSuccessInfo } from './components/AuthModal';
import { WelcomeLandingPage } from './components/WelcomeLandingPage';
import { WelcomeHomeView } from './components/WelcomeHomeView';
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

function createSampleBrandSlots(): MultiBrandState {
  return {
    profiles: [{ ...SAMPLE_PROFILE }, { ...EMPTY_PROFILE }, { ...EMPTY_PROFILE }],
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
    return createSampleBrandSlots();
  } catch {
    return createSampleBrandSlots();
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
  const [showHome, setShowHome] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftRevision, setDraftRevision] = useState(0);
  const [draftSyncTick, setDraftSyncTick] = useState(0);
  const [justSavedPulse, setJustSavedPulse] = useState(false);
  const [cloudSyncedPulse, setCloudSyncedPulse] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [guestPreview, setGuestPreview] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(GUEST_PREVIEW_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    tab: 'signup' | 'login';
    message: string | null;
  }>({ open: false, tab: 'signup', message: null });

  const isHydratedRef = useRef(false);
  const cloudLoadedUidRef = useRef<string | null>(null);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const pendingUpgradeRef = useRef<{ active: boolean; featureLabel?: string }>({
    active: false,
  });
  const pendingSignUpBusinessNameRef = useRef<string | null>(null);
  const justPaidRedirectRef = useRef(false);
  const guestPromptShownRef = useRef(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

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

  const [isSampleMode, setIsSampleMode] = useState<boolean>(() => {
    try {
      const savedSampleFlag = localStorage.getItem(STORAGE_KEYS.isSampleMode);
      if (savedSampleFlag !== null) {
        return savedSampleFlag === 'true';
      }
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

  const [welcomeToast, setWelcomeToast] = useState<{
    visible: boolean;
    title: string;
    message: string;
  } | null>(null);

  const buildCloudPayload = useCallback(
    (overrides?: Partial<CloudWorkspacePayload>): CloudWorkspacePayload => {
      const localFlyer = readStorageJson<FlyerDraft | null>(STORAGE_KEYS.draftFlyer, null);
      const localInvoice = readStorageJson<InvoiceDraft | null>(STORAGE_KEYS.draftInvoice, null);
      const localPromoQr = readStorageJson<PromoQrDraft | null>(STORAGE_KEYS.draftPromoQr, null);
      const localPricing = readStorageJson<PricingDraft | null>(STORAGE_KEYS.draftPricing, null);

      return {
        isPro,
        creditsRemaining,
        creditResetMonth:
          localStorage.getItem(STORAGE_KEYS.creditResetMonth) || getCurrentYearMonth(),
        activeBrandIndex: brandState.activeIndex,
        businessProfiles: brandState.profiles,
        settings,
        activeTool,
        isSampleMode,
        draftInvoice: localInvoice,
        draftPromoQr: localPromoQr,
        draftPricing: localPricing,
        draftFlyerMeta: stripFlyerDraftForCloud(localFlyer),
        ...overrides,
      };
    },
    [isPro, creditsRemaining, brandState, settings, activeTool, isSampleMode]
  );

  // Close account dropdown menu when clicking outside or pressing Escape
  useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [userMenuOpen]);

  // Verify Firestore connectivity gently on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Detect ?paid=true redirect from Stripe Checkout immediately and clean the URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('paid') === 'true') {
      justPaidRedirectRef.current = true;
      setIsPro(true);
      try {
        localStorage.setItem(STORAGE_KEYS.isPro, 'true');
        localStorage.setItem(STORAGE_KEYS.pendingPaid, 'true');
      } catch {
        // ignore storage errors
      }
      params.delete('paid');
      const remainingQuery = params.toString();
      const nextUrl = `${window.location.pathname}${remainingQuery ? `?${remainingQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  // Latest-state ref so onAuthStateChanged can migrate guest data without stale closures
  const latestLocalStateRef = useRef({
    brandState,
    settings,
    isPro,
    creditsRemaining,
    activeTool,
    isSampleMode,
    vaultItems,
  });
  useEffect(() => {
    latestLocalStateRef.current = {
      brandState,
      settings,
      isPro,
      creditsRemaining,
      activeTool,
      isSampleMode,
      vaultItems,
    };
  }, [brandState, settings, isPro, creditsRemaining, activeTool, isSampleMode, vaultItems]);

  // Subscribe to Firebase Auth & hydrate user's cloud workspace under their uid
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);

      if (!user) {
        cloudLoadedUidRef.current = null;
        if (cloudSaveTimerRef.current) {
          window.clearTimeout(cloudSaveTimerRef.current);
          cloudSaveTimerRef.current = null;
        }
        setAuthReady(true);

        if (justPaidRedirectRef.current) {
          justPaidRedirectRef.current = false;
          setWelcomeToast({
            visible: true,
            title: 'Welcome to BizPilot Plus',
            message:
              'Plus is unlocked on this device. Sign in or create a free account to save it permanently across all devices.',
          });
        }
        return;
      }

      try {
        const pendingPaid =
          justPaidRedirectRef.current ||
          localStorage.getItem(STORAGE_KEYS.pendingPaid) === 'true';
        const acctLocal = loadAccountLocalSnapshot(user.uid);
        const loaded = await loadUserCloudState(user.uid);
        const snap = latestLocalStateRef.current;

        const localFlyer =
          acctLocal?.draftFlyer ?? readStorageJson<FlyerDraft | null>(STORAGE_KEYS.draftFlyer, null);
        const localInvoice =
          acctLocal?.draftInvoice ?? readStorageJson<InvoiceDraft | null>(STORAGE_KEYS.draftInvoice, null);
        const localPromoQr =
          acctLocal?.draftPromoQr ?? readStorageJson<PromoQrDraft | null>(STORAGE_KEYS.draftPromoQr, null);
        const localPricing =
          acctLocal?.draftPricing ?? readStorageJson<PricingDraft | null>(STORAGE_KEYS.draftPricing, null);

        let effectiveIsPro = false;

        if (!loaded.exists || !loaded.workspace) {
          effectiveIsPro = Boolean(acctLocal?.isPro || snap.isPro || pendingPaid);
          const signUpBizName = String(
            pendingSignUpBusinessNameRef.current || user.displayName || ''
          ).trim();
          pendingSignUpBusinessNameRef.current = null;

          let initialBrands: MultiBrandState = acctLocal?.brandState ?? snap.brandState;
          let initialSampleMode = acctLocal ? acctLocal.isSampleMode : snap.isSampleMode;

          if (!acctLocal && signUpBizName) {
            initialBrands = {
              profiles: [
                { ...EMPTY_PROFILE, businessName: signUpBizName },
                { ...EMPTY_PROFILE },
                { ...EMPTY_PROFILE },
              ],
              activeIndex: 0,
            };
            initialSampleMode = false;
          }

          const currentMonth = getCurrentYearMonth();
          const initialCredits = acctLocal
            ? acctLocal.creditResetMonth === currentMonth
              ? acctLocal.creditsRemaining
              : MONTHLY_FREE_CREDITS
            : snap.creditsRemaining;
          const initialVault = acctLocal?.vaultItems ?? snap.vaultItems;
          const initialSettings = acctLocal?.settings ?? snap.settings;
          const initialTool = acctLocal?.activeTool ?? snap.activeTool;

          const initialPayload: CloudWorkspacePayload = {
            isPro: effectiveIsPro,
            creditsRemaining: initialCredits,
            creditResetMonth: currentMonth,
            activeBrandIndex: initialBrands.activeIndex,
            businessProfiles: initialBrands.profiles,
            settings: initialSettings,
            activeTool: initialTool,
            isSampleMode: initialSampleMode,
            draftInvoice: localInvoice,
            draftPromoQr: localPromoQr,
            draftPricing: localPricing,
            draftFlyerMeta: stripFlyerDraftForCloud(localFlyer),
          };

          await saveUserCloudState(user.uid, user.email, initialPayload, false);

          if (initialVault.length > 0) {
            await Promise.all(
              initialVault.slice(0, 100).map((item) => saveVaultItemToCloud(user.uid, item))
            );
          }

          writeStorageJson(STORAGE_KEYS.multiBrands, initialBrands, false);
          if (initialBrands.profiles[0]) {
            writeStorageJson(STORAGE_KEYS.profileLegacy, initialBrands.profiles[0], false);
          }
          writeStorageJson(STORAGE_KEYS.settings, initialSettings, false);
          writeStorageString(STORAGE_KEYS.isPro, String(effectiveIsPro), false);
          writeStorageString(STORAGE_KEYS.creditsRemaining, String(initialCredits), false);
          writeStorageString(STORAGE_KEYS.creditResetMonth, currentMonth, false);
          writeStorageString(STORAGE_KEYS.activeTool, initialTool, false);
          writeStorageString(STORAGE_KEYS.isSampleMode, String(initialSampleMode), false);
          writeStorageJson(STORAGE_KEYS.vault, initialVault, false);

          if (localInvoice) writeStorageJson(STORAGE_KEYS.draftInvoice, localInvoice, false);
          if (localPromoQr) writeStorageJson(STORAGE_KEYS.draftPromoQr, localPromoQr, false);
          if (localPricing) writeStorageJson(STORAGE_KEYS.draftPricing, localPricing, false);
          if (localFlyer) writeStorageJson(STORAGE_KEYS.draftFlyer, localFlyer, false);

          setBrandState(initialBrands);
          setSettings(initialSettings);
          setIsPro(effectiveIsPro);
          setCreditsRemaining(initialCredits);
          setActiveTool(initialTool);
          setIsSampleMode(initialSampleMode);
          setVaultItems(initialVault);
          setDraftRevision((prev) => prev + 1);

          saveAccountLocalSnapshot(user.uid, {
            brandState: initialBrands,
            isPro: effectiveIsPro,
            creditsRemaining: initialCredits,
            creditResetMonth: currentMonth,
            settings: initialSettings,
            vaultItems: initialVault,
            activeTool: initialTool,
            isSampleMode: initialSampleMode,
            draftFlyer: localFlyer,
            draftInvoice: localInvoice,
            draftPromoQr: localPromoQr,
            draftPricing: localPricing,
            updatedAt: new Date().toISOString(),
          });

          if (pendingPaid) {
            try {
              localStorage.removeItem(STORAGE_KEYS.pendingPaid);
            } catch {
              // ignore storage errors
            }
          }
        } else {
          const ws = loaded.workspace;
          effectiveIsPro = Boolean(ws.isPro || acctLocal?.isPro || pendingPaid);
          const currentMonth = getCurrentYearMonth();
          const credits =
            ws.creditResetMonth === currentMonth ? ws.creditsRemaining : MONTHLY_FREE_CREDITS;

          const nextBrands: MultiBrandState = {
            profiles: ws.businessProfiles,
            activeIndex: ws.activeBrandIndex,
          };

          const resolvedInvoice = ws.draftInvoice ?? localInvoice ?? null;
          const resolvedPromoQr = ws.draftPromoQr ?? localPromoQr ?? null;
          const resolvedPricing = ws.draftPricing ?? localPricing ?? null;
          const resolvedFlyer: FlyerDraft | null = ws.draftFlyerMeta
            ? {
                ...ws.draftFlyerMeta,
                photoDataUrl: localFlyer?.photoDataUrl ?? null,
                layers: localFlyer?.layers ?? [],
              }
            : localFlyer ?? null;

          writeStorageJson(STORAGE_KEYS.multiBrands, nextBrands, false);
          if (ws.businessProfiles[0]) {
            writeStorageJson(STORAGE_KEYS.profileLegacy, ws.businessProfiles[0], false);
          }
          writeStorageJson(STORAGE_KEYS.settings, ws.settings, false);
          writeStorageString(STORAGE_KEYS.isPro, String(effectiveIsPro), false);
          writeStorageString(STORAGE_KEYS.creditsRemaining, String(credits), false);
          writeStorageString(STORAGE_KEYS.creditResetMonth, currentMonth, false);
          writeStorageString(STORAGE_KEYS.activeTool, ws.activeTool, false);
          writeStorageString(STORAGE_KEYS.isSampleMode, String(ws.isSampleMode), false);
          writeStorageJson(STORAGE_KEYS.vault, loaded.vaultItems, false);

          if (resolvedInvoice) writeStorageJson(STORAGE_KEYS.draftInvoice, resolvedInvoice, false);
          if (resolvedPromoQr) writeStorageJson(STORAGE_KEYS.draftPromoQr, resolvedPromoQr, false);
          if (resolvedPricing) writeStorageJson(STORAGE_KEYS.draftPricing, resolvedPricing, false);
          if (resolvedFlyer) writeStorageJson(STORAGE_KEYS.draftFlyer, resolvedFlyer, false);

          setBrandState(nextBrands);
          setSettings(ws.settings);
          setIsPro(effectiveIsPro);
          setCreditsRemaining(credits);
          setActiveTool(ws.activeTool);
          setIsSampleMode(ws.isSampleMode);
          setVaultItems(loaded.vaultItems);
          setDraftRevision((prev) => prev + 1);

          saveAccountLocalSnapshot(user.uid, {
            brandState: nextBrands,
            isPro: effectiveIsPro,
            creditsRemaining: credits,
            creditResetMonth: currentMonth,
            settings: ws.settings,
            vaultItems: loaded.vaultItems,
            activeTool: ws.activeTool,
            isSampleMode: ws.isSampleMode,
            draftFlyer: resolvedFlyer,
            draftInvoice: resolvedInvoice,
            draftPromoQr: resolvedPromoQr,
            draftPricing: resolvedPricing,
            updatedAt: new Date().toISOString(),
          });

          if (pendingPaid || effectiveIsPro !== ws.isPro || ws.creditResetMonth !== currentMonth) {
            await saveUserCloudState(
              user.uid,
              user.email,
              {
                ...ws,
                isPro: effectiveIsPro,
                creditsRemaining: credits,
                creditResetMonth: currentMonth,
              },
              true
            );
          }
          if (pendingPaid) {
            try {
              localStorage.removeItem(STORAGE_KEYS.pendingPaid);
            } catch {
              // ignore storage errors
            }
          }
        }

        cloudLoadedUidRef.current = user.uid;
        setGuestPreview(false);
        try {
          sessionStorage.removeItem(GUEST_PREVIEW_SESSION_KEY);
        } catch {
          // ignore storage errors
        }
        setCloudSyncedPulse(true);
        window.setTimeout(() => setCloudSyncedPulse(false), 1800);

        if (pendingPaid) {
          justPaidRedirectRef.current = false;
          setWelcomeToast({
            visible: true,
            title: 'Welcome to BizPilot Plus',
            message: `Your membership is active and saved permanently to ${user.email || 'your account'}.`,
          });
        } else if (pendingUpgradeRef.current.active) {
          const pendingFeature = pendingUpgradeRef.current.featureLabel;
          pendingUpgradeRef.current = { active: false };
          if (effectiveIsPro) {
            setWelcomeToast({
              visible: true,
              title: 'BizPilot Plus Already Active',
              message: `Welcome back! Your Plus membership is unlocked on ${user.email || 'this account'}.`,
            });
          } else {
            setCheckoutModal({
              open: true,
              reason: pendingFeature ? 'plus_feature' : 'upgrade',
              featureLabel: pendingFeature,
            });
          }
        }
      } catch (err) {
        console.warn('Cloud workspace sync notice (using localStorage account fallback):', err);
        const fallbackLocal = loadAccountLocalSnapshot(user.uid);
        const pendingPaidFallback =
          justPaidRedirectRef.current ||
          localStorage.getItem(STORAGE_KEYS.pendingPaid) === 'true';
        const fallbackIsPro = Boolean(fallbackLocal?.isPro || pendingPaidFallback);

        if (fallbackLocal) {
          setBrandState(fallbackLocal.brandState);
          setSettings(fallbackLocal.settings);
          setIsPro(fallbackIsPro);
          setCreditsRemaining(fallbackLocal.creditsRemaining);
          setActiveTool(fallbackLocal.activeTool);
          setIsSampleMode(fallbackLocal.isSampleMode);
          setVaultItems(fallbackLocal.vaultItems);
          if (fallbackLocal.draftFlyer) {
            writeStorageJson(STORAGE_KEYS.draftFlyer, fallbackLocal.draftFlyer, false);
          }
          if (fallbackLocal.draftInvoice) {
            writeStorageJson(STORAGE_KEYS.draftInvoice, fallbackLocal.draftInvoice, false);
          }
          if (fallbackLocal.draftPromoQr) {
            writeStorageJson(STORAGE_KEYS.draftPromoQr, fallbackLocal.draftPromoQr, false);
          }
          if (fallbackLocal.draftPricing) {
            writeStorageJson(STORAGE_KEYS.draftPricing, fallbackLocal.draftPricing, false);
          }
          setDraftRevision((prev) => prev + 1);
        } else if (pendingPaidFallback) {
          setIsPro(true);
          writeStorageString(STORAGE_KEYS.isPro, 'true', false);
        }

        if (pendingPaidFallback) {
          justPaidRedirectRef.current = false;
          setWelcomeToast({
            visible: true,
            title: 'Welcome to BizPilot Plus',
            message:
              'Your membership is unlocked on this device and will sync to the cloud automatically.',
          });
        }

        cloudLoadedUidRef.current = user.uid;
        if (pendingUpgradeRef.current.active) {
          const pendingFeature = pendingUpgradeRef.current.featureLabel;
          pendingUpgradeRef.current = { active: false };
          if (!fallbackIsPro) {
            setCheckoutModal({
              open: true,
              reason: pendingFeature ? 'plus_feature' : 'upgrade',
              featureLabel: pendingFeature,
            });
          }
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, []);

  // Auto-dismiss welcome toast gently after 8 seconds
  useEffect(() => {
    if (!welcomeToast?.visible) return;
    const timer = window.setTimeout(() => setWelcomeToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [welcomeToast]);

  // Listen for global save notifications from any tool or draft editor
  useEffect(() => {
    let pulseTimer: number | undefined;
    const handleSaved = () => {
      setJustSavedPulse(true);
      setDraftSyncTick((prev) => prev + 1);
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
    writeStorageString(STORAGE_KEYS.isSampleMode, String(isSampleMode), false);
  }, [brandState, settings, vaultItems, isPro, creditsRemaining, activeTool, isSampleMode]);

  // Account-keyed localStorage snapshot + debounced Firestore sync while signed in
  useEffect(() => {
    if (!authReady || !currentUser || cloudLoadedUidRef.current !== currentUser.uid) {
      return;
    }

    const uid = currentUser.uid;
    const email = currentUser.email;

    saveAccountLocalSnapshot(uid, {
      brandState,
      isPro,
      creditsRemaining,
      creditResetMonth: getCurrentYearMonth(),
      settings,
      vaultItems,
      activeTool,
      isSampleMode,
      draftFlyer: readStorageJson<FlyerDraft | null>(STORAGE_KEYS.draftFlyer, null),
      draftInvoice: readStorageJson<InvoiceDraft | null>(STORAGE_KEYS.draftInvoice, null),
      draftPromoQr: readStorageJson<PromoQrDraft | null>(STORAGE_KEYS.draftPromoQr, null),
      draftPricing: readStorageJson<PricingDraft | null>(STORAGE_KEYS.draftPricing, null),
      updatedAt: new Date().toISOString(),
    });

    if (cloudSaveTimerRef.current) {
      window.clearTimeout(cloudSaveTimerRef.current);
    }

    cloudSaveTimerRef.current = window.setTimeout(() => {
      const payload = buildCloudPayload();
      void saveUserCloudState(uid, email, payload, true)
        .then(() => {
          setCloudSyncedPulse(true);
          window.setTimeout(() => setCloudSyncedPulse(false), 1200);
        })
        .catch((err) => {
          console.warn('Cloud auto-save skipped:', err);
        });
    }, 1200);

    return () => {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [
    authReady,
    currentUser,
    brandState,
    settings,
    vaultItems,
    isPro,
    creditsRemaining,
    activeTool,
    isSampleMode,
    draftSyncTick,
    buildCloudPayload,
  ]);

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
    if (
      isSampleMode &&
      String(updated.businessName || '').trim() !== SAMPLE_PROFILE.businessName
    ) {
      setIsSampleMode(false);
      writeStorageString(STORAGE_KEYS.isSampleMode, 'false', false);
    }
  };

  const handleExitSampleMode = () => {
    setIsSampleMode(false);
    writeStorageString(STORAGE_KEYS.isSampleMode, 'false', true);
    if (!currentUser && !guestPromptShownRef.current) {
      guestPromptShownRef.current = true;
      setWelcomeToast({
        visible: true,
        title: 'Save your business to the cloud',
        message:
          'You are in Guest mode. Create a free account in the top-right to keep your business synced on every device.',
      });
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
    if (currentUser && cloudLoadedUidRef.current === currentUser.uid) {
      void saveVaultItemToCloud(currentUser.uid, newItem).catch((err) => {
        console.warn('Cloud vault item save skipped:', err);
      });
    }
    return true;
  };

  const handleDeleteVaultItem = (id: string) => {
    const next = vaultItems.filter((item) => item.id !== id);
    setVaultItems(next);
    writeStorageJson(STORAGE_KEYS.vault, next, true);
    if (currentUser && cloudLoadedUidRef.current === currentUser.uid) {
      void deleteVaultItemFromCloud(currentUser.uid, id).catch((err) => {
        console.warn('Cloud vault delete skipped:', err);
      });
    }
  };

  const handleClearVault = () => {
    const oldIds = vaultItems.map((item) => item.id);
    setVaultItems([]);
    writeStorageJson(STORAGE_KEYS.vault, [], true);
    if (currentUser && cloudLoadedUidRef.current === currentUser.uid && oldIds.length > 0) {
      void clearAllVaultItemsInCloud(currentUser.uid, oldIds).catch((err) => {
        console.warn('Cloud vault clear skipped:', err);
      });
    }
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

  const handleRedeemAccessCode = () => {
    setIsPro(true);
    writeStorageString(STORAGE_KEYS.isPro, 'true', true);
    if (currentUser && cloudLoadedUidRef.current === currentUser.uid) {
      void saveUserCloudState(
        currentUser.uid,
        currentUser.email,
        buildCloudPayload({ isPro: true }),
        true
      ).catch((err) => {
        console.warn('Cloud Plus status update skipped:', err);
      });
    }
    setWelcomeToast({
      visible: true,
      title: 'Welcome to BizPilot Plus',
      message: currentUser?.email
        ? `Promo code accepted and saved permanently to ${currentUser.email}.`
        : 'Promo code accepted on this device. Sign in to sync Plus across all devices.',
    });
  };

  const handleOpenAuth = (tab: 'signup' | 'login' = 'signup', message?: string) => {
    pendingUpgradeRef.current = { active: false };
    setAuthModal({
      open: true,
      tab,
      message: message ?? null,
    });
  };

  const handleContinueAsGuest = () => {
    setGuestPreview(true);
    setShowHome(true);
    try {
      sessionStorage.setItem(GUEST_PREVIEW_SESSION_KEY, 'true');
    } catch {
      // ignore storage errors
    }
  };

  const handleAuthSuccess = (info?: AuthSuccessInfo) => {
    setAuthModal((prev) => ({ ...prev, open: false }));
    setGuestPreview(false);
    setShowHome(true);
    try {
      sessionStorage.removeItem(GUEST_PREVIEW_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    const enteredBizName = String(info?.businessName || '').trim();
    if (info?.isNewSignUp && enteredBizName) {
      pendingSignUpBusinessNameRef.current = enteredBizName;
      // Also update immediately in case onAuthStateChanged already completed before onSuccess
      if (auth.currentUser && cloudLoadedUidRef.current === auth.currentUser.uid) {
        setBrandState((prev) => {
          const updatedProfiles = prev.profiles.map((p, idx) =>
            idx === 0 ? { ...p, businessName: enteredBizName } : p
          );
          return { ...prev, profiles: updatedProfiles, activeIndex: 0 };
        });
        setIsSampleMode(false);
      }
    }
  };

  const handleSignOut = async () => {
    if (cloudSaveTimerRef.current) {
      window.clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    cloudLoadedUidRef.current = null;
    setUserMenuOpen(false);
    setGuestPreview(false);
    try {
      sessionStorage.removeItem(GUEST_PREVIEW_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    try {
      await signOut(auth);
    } catch (err) {
      console.warn('Sign out error:', err);
    }
    // Reset active screen state so private data never lingers on shared devices
    const sampleBrands = createSampleBrandSlots();
    setBrandState(sampleBrands);
    setIsSampleMode(true);
    setVaultItems([]);
    setIsPro(false);
    setCreditsRemaining(MONTHLY_FREE_CREDITS);
    try {
      localStorage.setItem(STORAGE_KEYS.isPro, 'false');
      localStorage.removeItem(STORAGE_KEYS.pendingPaid);
      localStorage.removeItem(STORAGE_KEYS.draftInvoice);
      localStorage.removeItem(STORAGE_KEYS.draftPromoQr);
      localStorage.removeItem(STORAGE_KEYS.draftPricing);
      localStorage.removeItem(STORAGE_KEYS.draftFlyer);
      localStorage.setItem(STORAGE_KEYS.multiBrands, JSON.stringify(sampleBrands));
      localStorage.setItem(STORAGE_KEYS.vault, '[]');
      localStorage.setItem(STORAGE_KEYS.isSampleMode, 'true');
    } catch {
      // ignore storage errors
    }
    setDraftRevision((prev) => prev + 1);
    setWelcomeToast({
      visible: true,
      title: 'Signed out',
      message: 'Your business profiles, drafts, and Plus membership stay safely saved in your account.',
    });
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
    if (!currentUser) {
      pendingUpgradeRef.current = { active: true, featureLabel };
      setAuthModal({
        open: true,
        tab: 'signup',
        message:
          'Create your free account first so your Plus membership and business data stay saved across all your devices.',
      });
      return;
    }
    setCheckoutModal({
      open: true,
      reason: featureLabel ? 'plus_feature' : 'upgrade',
      featureLabel,
    });
  };

  const selectHome = () => {
    setShowHome(true);
    setMobileMenuOpen(false);
  };

  const selectTool = (toolId: ToolId) => {
    setShowHome(false);
    setActiveTool(toolId);
    writeStorageString(STORAGE_KEYS.activeTool, toolId, false);
    setMobileMenuOpen(false);
  };

  const activeNavMeta = showHome
    ? { label: 'Home', description: 'Quick start overview' }
    : activeTool === 'vault'
      ? { label: 'Saved Vault', description: 'Bookmarked outputs & exports' }
      : TOOL_NAV_ITEMS.find((t) => t.id === activeTool) ?? TOOL_NAV_ITEMS[0];

  const coreTools = TOOL_NAV_ITEMS.filter((t) => !t.plusOnly);
  const plusTools = TOOL_NAV_ITEMS.filter((t) => t.plusOnly);

  // Brief dark-blue session check screen so returning users never flash the login gate
  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#040b18] text-slate-100 p-6">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-2xl bg-emerald-400/25 blur-xl scale-150 animate-pulse"
          />
          <BrandLogo
            sizeClass="w-16 h-16"
            className="relative rounded-2xl border-emerald-400/50 shadow-[0_0_28px_rgba(52,211,153,0.45)]"
          />
        </div>
        <p className="mt-4 text-xs font-medium text-slate-300/90 tracking-wide">
          Loading BizPilot AI...
        </p>
      </div>
    );
  }

  // Welcoming Landing Page on arrival for signed-out visitors (unless Demo Preview is chosen)
  if (!currentUser && !guestPreview) {
    return (
      <div className="relative min-h-screen bg-[#040b18] text-slate-50">
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none overflow-hidden"
        >
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[820px] h-[480px] rounded-full bg-emerald-500/12 blur-[140px]" />
          <div className="absolute bottom-[-140px] left-[8%] w-[560px] h-[420px] rounded-full bg-blue-600/16 blur-[150px]" />
          <div className="absolute top-[34%] right-[-100px] w-[460px] h-[460px] rounded-full bg-cyan-500/10 blur-[140px]" />
        </div>
        <CursorAuroraCanvas enabled={settings.cursorContrailEnabled} theme="dark" />
        <WelcomeLandingPage
          onSignIn={() => setAuthModal({ open: true, tab: 'login', message: null })}
          onStartFree={() => setAuthModal({ open: true, tab: 'signup', message: null })}
          onTrySample={handleContinueAsGuest}
        />
        <AuthModal
          isOpen={authModal.open}
          variant="modal"
          initialTab={authModal.tab}
          contextMessage={authModal.message}
          onClose={() => {
            pendingUpgradeRef.current = { active: false };
            setAuthModal((prev) => ({ ...prev, open: false }));
          }}
          onSuccess={handleAuthSuccess}
        />
      </div>
    );
  }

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
                selectHome();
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

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Subtle Sync Status Indicator */}
            <span
              aria-live="polite"
              title={
                currentUser
                  ? 'Synced automatically to your cloud account'
                  : 'Auto-saved to this browser'
              }
              className={`hidden xl:inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-all duration-300 ease-out whitespace-nowrap shrink-0 ${
                justSavedPulse || cloudSyncedPulse
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/35'
                  : 'text-slate-500 dark:text-slate-400 bg-transparent border border-transparent'
              }`}
            >
              {currentUser ? (
                <>
                  <Cloud className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>{cloudSyncedPulse ? 'Synced' : 'Cloud sync'}</span>
                </>
              ) : (
                <>
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Saved locally</span>
                </>
              )}
            </span>

            {isPro ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] sm:min-h-[34px] rounded-full bg-emerald-500/15 border border-emerald-500/35 text-xs font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">BizPilot Plus</span>
                <span className="sm:hidden">Plus</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openPlusUpgradeModal()}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 min-h-[38px] sm:min-h-[34px] text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-full transition-all duration-200 ease-out whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Upgrade · $10/mo</span>
                <span className="sm:hidden">Plus</span>
              </button>
            )}

            {/* Account Sign In / Profile Pill */}
            {currentUser ? (
              <div ref={userMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={userMenuOpen}
                  className="inline-flex items-center gap-1.5 pl-1.5 pr-2 sm:pr-2.5 min-h-[38px] sm:min-h-[34px] rounded-full bg-slate-100 dark:bg-slate-900/90 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-all cursor-pointer"
                >
                  <span className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[11px] font-bold uppercase shrink-0">
                    {(currentUser.email || 'U').charAt(0)}
                  </span>
                  <span className="hidden md:inline max-w-[140px] truncate">
                    {currentUser.email || 'Account'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-60 rounded-xl glass-card border border-slate-200 dark:border-emerald-500/25 shadow-xl p-1.5 z-50 animate-enter"
                  >
                    <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800/80 mb-1">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-50 truncate">
                        {currentUser.email}
                      </p>
                      <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
                        <Cloud className="w-3 h-3 shrink-0" />
                        <span>{isPro ? 'BizPilot Plus · Synced' : 'Free Plan · Synced'}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer text-left"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                      <span>Account &amp; Settings</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleSignOut()}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer text-left"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleOpenAuth('login')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[38px] sm:min-h-[34px] text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-900/90 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">Sign In / Create Account</span>
                <span className="sm:hidden">Sign In</span>
              </button>
            )}

            {/* Settings Gear Button */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Open workspace settings"
              title="Account & Settings (Theme, Promo Code & Backup)"
              className="min-h-[38px] min-w-[38px] sm:min-h-[34px] sm:min-w-[34px] inline-flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-200 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/70 transition-all duration-200 ease-out cursor-pointer shrink-0"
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
                <button
                  type="button"
                  onClick={selectHome}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-semibold transition-all duration-200 ease-out cursor-pointer mb-4 ${
                    showHome
                      ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <Home
                    className={`w-4 h-4 shrink-0 ${
                      showHome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <span>Home</span>
                </button>

                <p className="px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400/85 mb-2">
                  Core AI Tools
                </p>
                <nav aria-label="Primary tools" className="space-y-1">
                  {coreTools.map((item) => {
                    const Icon = item.icon;
                    const active = !showHome && activeTool === item.id;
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
                    const active = !showHome && activeTool === item.id;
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
                    !showHome && activeTool === 'vault'
                      ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-950 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3 text-sm font-semibold">
                    <Bookmark
                      className={`w-4 h-4 ${
                        !showHome && activeTool === 'vault'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <span>Saved Vault</span>
                  </span>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      !showHome && activeTool === 'vault'
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {vaultItems.length}
                  </span>
                </button>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-200 dark:border-slate-800/80">
              {isPro ? (
                <div className="rounded-xl p-3.5 bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>BizPilot Plus Active</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    Unlimited AI generations, Graphic Studio, PDF Invoices &amp; 3 Brand Profiles unlocked.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl p-3.5 bg-slate-50/90 dark:bg-[#040b18]/70 border border-slate-200 dark:border-emerald-500/20 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Free Plan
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
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Upgrade for unlimited AI, Promo Studio &amp; PDF estimates.
                  </p>
                  <button
                    type="button"
                    onClick={() => openPlusUpgradeModal()}
                    className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Upgrade to Plus — $10/mo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenAuth(
                        'login',
                        'Sign in to restore your BizPilot Plus membership and cloud workspace.'
                      )
                    }
                    className="w-full text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
                  >
                    {currentUser ? 'Manage Account' : 'Sign In / Restore Plus'}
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
                    <button
                      type="button"
                      onClick={selectHome}
                      className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-semibold transition-all duration-200 ease-out ${
                        showHome
                          ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <Home
                        className={`w-4 h-4 shrink-0 ${
                          showHome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      />
                      <span>Home</span>
                    </button>

                    {TOOL_NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active = !showHome && activeTool === item.id;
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
                        !showHome && activeTool === 'vault'
                          ? 'bg-emerald-500/15 text-slate-950 dark:text-white border border-emerald-500/40'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Bookmark
                          className={`w-4 h-4 ${
                            !showHome && activeTool === 'vault'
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
                      credits left
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        openPlusUpgradeModal();
                      }}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      <span>Upgrade to Plus — $10/mo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        handleOpenAuth(
                          'login',
                          'Sign in to restore your BizPilot Plus membership and cloud workspace.'
                        );
                      }}
                      className="w-full text-center text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
                    >
                      {currentUser ? 'Account Settings' : 'Sign In / Restore Plus'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Workspace Content — Clean & Focused Above the Fold */}
          <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
            {/* Compact Single-Line Active Business Bar (Collapsed by Default) */}
            <div className="no-print">
              <BusinessProfileBar
                profiles={brandState.profiles}
                activeIndex={brandState.activeIndex}
                isPro={isPro}
                isSampleMode={isSampleMode}
                openSignal={setupOpenSignal}
                onSelectBrand={handleSelectBrand}
                onUpdateActiveProfile={handleUpdateActiveProfile}
                onExitSampleMode={handleExitSampleMode}
                onRequireUpgrade={() =>
                  openPlusUpgradeModal('Multi-Brand Profile Switcher (Up to 3 Brands)')
                }
              />
            </div>

            {/* Subtle Contextual Breadcrumb */}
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
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  {creditsRemaining} / {MONTHLY_FREE_CREDITS} free credits left
                </span>
              )}
            </div>

            {/* Active View Viewport (Guided Home Dashboard or Selected AI Tool) */}
            {showHome ? (
              <WelcomeHomeView
                profile={activeProfile}
                userDisplayName={currentUser?.displayName ?? null}
                userEmail={currentUser?.email ?? null}
                isGuestPreview={!currentUser}
                isSampleMode={isSampleMode}
                isPro={isPro}
                creditsRemaining={creditsRemaining}
                monthlyFreeCredits={MONTHLY_FREE_CREDITS}
                vaultItems={vaultItems}
                onNavigateTool={selectTool}
                onOpenBusinessSetup={() => setSetupOpenSignal((prev) => prev + 1)}
                onOpenUpgrade={() => openPlusUpgradeModal()}
              />
            ) : (
              <>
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
              </>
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

      {/* Settings Drawer / Modal (Account, Theme, Cursor, Promo Code & Backup/Restore) */}
      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        userEmail={currentUser?.email ?? null}
        isPro={isPro}
        proAccessCode={PRO_ACCESS_CODE}
        onRedeemAccessCode={handleRedeemAccessCode}
        onOpenAuth={handleOpenAuth}
        onSignOut={currentUser ? () => void handleSignOut() : undefined}
        onUpdateSettings={handleUpdateSettings}
        onDownloadBackup={handleDownloadBackup}
        onRestoreBackup={handleRestoreBackup}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Stripe Checkout Modal */}
      <StripeModal
        isOpen={checkoutModal.open}
        reason={checkoutModal.reason}
        featureLabel={checkoutModal.featureLabel}
        userEmail={currentUser?.email ?? null}
        stripePaymentLink={STRIPE_PAYMENT_LINK}
        onClose={() => setCheckoutModal({ open: false, reason: 'upgrade' })}
        onOpenSignIn={() => {
          pendingUpgradeRef.current = {
            active: !currentUser,
            featureLabel: checkoutModal.featureLabel,
          };
          setAuthModal({
            open: true,
            tab: currentUser ? 'login' : 'signup',
            message: currentUser
              ? 'Switch to the account you want your BizPilot Plus membership attached to.'
              : 'Create your free account first so your Plus membership and business data stay saved across all your devices.',
          });
        }}
      />

      {/* Account Sign Up / Log In Modal */}
      <AuthModal
        isOpen={authModal.open}
        variant="modal"
        initialTab={authModal.tab}
        contextMessage={authModal.message}
        onClose={() => {
          pendingUpgradeRef.current = { active: false };
          setAuthModal((prev) => ({ ...prev, open: false }));
        }}
        onSuccess={handleAuthSuccess}
      />

      {/* Welcome to BizPilot Plus Confirmation Toast */}
      {welcomeToast?.visible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[380px] z-[70] glass-card rounded-2xl p-4 border border-emerald-500/50 shadow-2xl animate-enter no-print"
        >
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {welcomeToast.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                {welcomeToast.message}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setWelcomeToast(null)}
              className="p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-md cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
