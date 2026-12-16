// ============================================================================
// BIZPILOT AI — STRIPE BILLING & PRO UNLOCK CONFIGURATION
// Live Stripe Payment Link URL (configured to redirect back with ?paid=true).
// ============================================================================
export const STRIPE_PAYMENT_LINK = 'https://buy.stripe.com/eVqbJ0dvM2DJd176LlfUQ00';
export const PRO_ACCESS_CODE = 'BIZPRO10';

import { useEffect, useState } from 'react';
import {
  Bookmark,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Lock,
  Megaphone,
  Menu,
  MessageSquareQuote,
  Send,
  Terminal,
  X,
} from 'lucide-react';
import type { BusinessProfile, SavedVaultItem, ToolId, VaultCategory } from './types';
import { DEFAULT_PROFILE } from './presets';
import { BusinessProfileBar } from './components/BusinessProfileBar';
import { SavedVault } from './components/SavedVault';
import { StripeModal } from './components/StripeModal';
import { SocialEngineTool } from './components/tools/SocialEngineTool';
import { ReviewResponderTool } from './components/tools/ReviewResponderTool';
import { LeadFollowUpTool } from './components/tools/LeadFollowUpTool';
import { AdOfferTool } from './components/tools/AdOfferTool';
import { StaffSopTool } from './components/tools/StaffSopTool';
import { PromptArchitectTool } from './components/tools/PromptArchitectTool';

const STORAGE_KEYS = {
  profile: 'bizpilot_business_profile_v1',
  vault: 'bizpilot_saved_vault_v1',
  isPro: 'bizpilot_pro_unlocked_v1',
} as const;

const PRO_ONLY_TOOLS: ReadonlySet<ToolId> = new Set([
  'followup',
  'ads',
  'sop',
  'prompt',
  'vault',
]);

interface NavToolItem {
  id: ToolId;
  label: string;
  shortLabel: string;
  description: string;
  icon: typeof CalendarDays;
}

const TOOL_NAV_ITEMS: NavToolItem[] = [
  {
    id: 'social',
    label: '30-Day Social Engine',
    shortLabel: 'Social Engine',
    description: 'Reels hooks, captions & promos',
    icon: CalendarDays,
  },
  {
    id: 'review',
    label: 'Google Review Responder',
    shortLabel: 'Review Responder',
    description: 'Short, Warm & SEO replies',
    icon: MessageSquareQuote,
  },
  {
    id: 'followup',
    label: 'Lead Follow-Up Writer',
    shortLabel: 'Lead Follow-Up',
    description: 'SMS, Email & DM sequences',
    icon: Send,
  },
  {
    id: 'ads',
    label: 'Website, Ad & Offer Copy',
    shortLabel: 'Ads & Offers',
    description: 'Meta ads, hero & seasonal offers',
    icon: Megaphone,
  },
  {
    id: 'sop',
    label: 'Staff SOP & Checklists',
    shortLabel: 'Staff SOPs',
    description: 'Opening/closing & phone scripts',
    icon: ClipboardCheck,
  },
  {
    id: 'prompt',
    label: 'Master AI Prompt Architect',
    shortLabel: 'Prompt Architect',
    description: 'Claude XML, ChatGPT & Gemini',
    icon: Terminal,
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

export default function App() {
  const [activeTool, setActiveTool] = useState<ToolId>('social');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [profile, setProfile] = useState<BusinessProfile>(() =>
    loadJsonFromStorage<BusinessProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );

  const [vaultItems, setVaultItems] = useState<SavedVaultItem[]>(() =>
    loadJsonFromStorage<SavedVaultItem[]>(STORAGE_KEYS.vault, [])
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
    toolId?: ToolId;
    featureName?: string;
  }>({ open: false });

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

  const handleProfileChange = (updated: BusinessProfile) => {
    setProfile(updated);
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(updated));
  };

  const handleSaveToVault = (item: {
    category: VaultCategory;
    title: string;
    subtitle: string;
    content: string;
  }): boolean => {
    if (!isPro) {
      setCheckoutModal({
        open: true,
        toolId: 'vault',
        featureName: 'Saved Vault & Export',
      });
      return false;
    }
    const newItem: SavedVaultItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      category: item.category,
      title: item.title,
      subtitle: item.subtitle,
      content: item.content,
      createdAt: new Date().toISOString(),
      businessName: profile.businessName || 'My Business',
    };
    const next = [newItem, ...vaultItems];
    setVaultItems(next);
    localStorage.setItem(STORAGE_KEYS.vault, JSON.stringify(next));
    return true;
  };

  const handleDeleteVaultItem = (id: string) => {
    const next = vaultItems.filter((item) => item.id !== id);
    setVaultItems(next);
    localStorage.setItem(STORAGE_KEYS.vault, JSON.stringify(next));
  };

  const handleClearVault = () => {
    setVaultItems([]);
    localStorage.setItem(STORAGE_KEYS.vault, JSON.stringify([]));
  };

  const handleBeforeGenerate = (): boolean => {
    if (isPro) return true;
    if (PRO_ONLY_TOOLS.has(activeTool)) {
      const meta = TOOL_NAV_ITEMS.find((t) => t.id === activeTool);
      setCheckoutModal({
        open: true,
        toolId: activeTool,
        featureName: meta?.label || 'This tool',
      });
      return false;
    }
    return true;
  };

  const handleGenerationSuccess = () => {
    // Tools 1 & 2 are unlimited on the Free Plan; Pro tools require isPro.
  };

  const handleUnlockSuccess = () => {
    setIsPro(true);
    localStorage.setItem(STORAGE_KEYS.isPro, JSON.stringify(true));
    setCheckoutModal({ open: false });
    setUnlockBannerVisible(true);
  };

  const selectTool = (toolId: ToolId) => {
    if (!isPro && PRO_ONLY_TOOLS.has(toolId)) {
      setMobileMenuOpen(false);
      const featureName =
        toolId === 'vault'
          ? 'Saved Vault & Export'
          : TOOL_NAV_ITEMS.find((t) => t.id === toolId)?.label || 'Pro Tool';
      setCheckoutModal({ open: true, toolId, featureName });
      return;
    }
    setActiveTool(toolId);
    setMobileMenuOpen(false);
  };

  const activeNavMeta =
    activeTool === 'vault'
      ? { label: 'Saved Vault', description: 'Bookmarked outputs & exports' }
      : TOOL_NAV_ITEMS.find((t) => t.id === activeTool) ?? TOOL_NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle workspace navigation"
            className="lg:hidden p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectTool('social');
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-lg bg-slate-900 text-emerald-400 flex items-center justify-center">
              <Compass className="w-4 h-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              BizPilot AI
            </span>
          </a>
        </div>

        <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-600">
          {TOOL_NAV_ITEMS.slice(0, 4).map((item) => {
            const locked = !isPro && PRO_ONLY_TOOLS.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTool(item.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTool === item.id
                    ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600 decoration-2'
                    : locked
                      ? 'text-slate-400 hover:text-slate-700'
                      : 'hover:text-slate-900'
                }`}
              >
                {locked && <Lock className="w-3 h-3" />}
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => selectTool('vault')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
              activeTool === 'vault'
                ? 'text-slate-900 underline underline-offset-8 decoration-emerald-600 decoration-2'
                : !isPro
                  ? 'text-slate-400 hover:text-slate-700'
                  : 'hover:text-slate-900'
            }`}
          >
            {!isPro && <Lock className="w-3 h-3" />}
            <span>Saved Vault ({vaultItems.length})</span>
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {isPro ? (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Pro Plan Active (All 6 Tools Unlocked)</span>
            </div>
          ) : (
            <>
              <span className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 tabular-nums">
                Free Plan (2/6 Tools)
              </span>
              <a
                href={STRIPE_PAYMENT_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Upgrade ($10/mo)</span>
              </a>
            </>
          )}
        </div>
      </header>

      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 border-r border-slate-200 bg-white px-4 py-6 justify-between no-print">
          <div className="space-y-6">
            <div>
              <p className="px-3 text-xs font-semibold text-slate-400 mb-2">
                AI Business Tools
              </p>
              <nav aria-label="Primary tools" className="space-y-1">
                {TOOL_NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTool === item.id;
                  const locked = !isPro && PRO_ONLY_TOOLS.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTool(item.id)}
                      className={`w-full flex items-start justify-between gap-2 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white'
                          : locked
                            ? 'text-slate-500 hover:bg-slate-50'
                            : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-start gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            active
                              ? 'text-emerald-400'
                              : locked
                                ? 'text-slate-400'
                                : 'text-slate-500'
                          }`}
                        />
                        <span className="min-w-0 block">
                          <span className="block text-sm font-semibold truncate">
                            {item.label}
                          </span>
                          <span
                            className={`block text-xs truncate ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {item.description}
                          </span>
                        </span>
                      </span>

                      {locked && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0 mt-0.5">
                          <Lock className="w-3 h-3 text-slate-500" />
                          Pro — $10/mo
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-slate-200">
              <p className="px-3 text-xs font-semibold text-slate-400 mb-2">Library</p>
              <button
                type="button"
                onClick={() => selectTool('vault')}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                  activeTool === 'vault'
                    ? 'bg-slate-900 text-white'
                    : !isPro
                      ? 'text-slate-500 hover:bg-slate-50'
                      : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-3 text-sm font-semibold">
                  <Bookmark
                    className={`w-4 h-4 ${
                      activeTool === 'vault'
                        ? 'text-emerald-400'
                        : !isPro
                          ? 'text-slate-400'
                          : 'text-slate-500'
                    }`}
                  />
                  <span>Saved Vault</span>
                </span>
                {isPro ? (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      activeTool === 'vault' ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {vaultItems.length}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0">
                    <Lock className="w-3 h-3 text-slate-500" />
                    Pro — $10/mo
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200 px-3 space-y-3">
            {isPro ? (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-emerald-700">
                  Pro Plan Active
                </div>
                <p className="text-xs text-slate-500">
                  All 6 tools and Saved Vault unlocked with unlimited use.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Free Plan</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    2/6 Tools
                  </span>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Tools 1 & 2 are unlimited free forever. Upgrade for Tools 3–6 & Saved Vault.
                </p>
                <button
                  type="button"
                  onClick={() => setCheckoutModal({ open: true })}
                  className="w-full py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Unlock All 6 Tools ($10/mo)
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex no-print">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 p-4 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-4">
                <div className="flex items-center justify-between px-2 pb-3 border-b border-slate-100">
                  <span className="font-display font-bold text-slate-900">BizPilot AI</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1 text-slate-500"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="space-y-1">
                  {TOOL_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTool === item.id;
                    const locked = !isPro && PRO_ONLY_TOOLS.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTool(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left text-sm font-semibold transition-colors ${
                          active
                            ? 'bg-slate-900 text-white'
                            : locked
                              ? 'text-slate-500 hover:bg-slate-50'
                              : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {locked && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0">
                            <Lock className="w-3 h-3 text-slate-500" />
                            Pro — $10/mo
                          </span>
                        )}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => selectTool('vault')}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-left text-sm font-semibold transition-colors ${
                      activeTool === 'vault'
                        ? 'bg-slate-900 text-white'
                        : !isPro
                          ? 'text-slate-500 hover:bg-slate-50'
                          : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Bookmark
                        className={`w-4 h-4 ${
                          activeTool === 'vault' ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      />
                      <span>Saved Vault</span>
                    </span>
                    {isPro ? (
                      <span className="font-mono text-xs tabular-nums">{vaultItems.length}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0">
                        <Lock className="w-3 h-3 text-slate-500" />
                        Pro — $10/mo
                      </span>
                    )}
                  </button>
                </nav>
              </div>

              {!isPro && (
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="text-xs text-slate-600 tabular-nums">
                    Free Plan: <strong className="text-slate-900">2/6 Tools</strong> unlocked
                  </div>
                  <a
                    href={STRIPE_PAYMENT_LINK}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block w-full text-center py-2.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                  >
                    Unlock All 6 Tools — $10/mo
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Pro Unlocked Confirmation Banner */}
          {unlockBannerVisible && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 no-print">
              <div className="flex items-center gap-2.5 text-sm text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>BizPilot AI Pro is unlocked.</strong> You now have unlimited generations across all six tools.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setUnlockBannerVisible(false)}
                className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Sleek Landing Hero Banner when not yet unlocked */}
          {!isPro && (
            <section className="bg-slate-900 text-white rounded-2xl px-6 py-7 lg:px-8 lg:py-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 no-print">
              <div className="max-w-2xl space-y-2.5">
                <p className="text-xs font-medium text-emerald-400">
                  Built for Salons · Med-Spas · Contractors · Dentists · Realtors · Local Shops
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-balance">
                  Replace 5 expensive marketing tools with one AI workspace built for your local business — $10/month.
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Use the{' '}
                  <strong className="text-white">Social Media Content Engine</strong> and{' '}
                  <strong className="text-white">Google Review Responder</strong> free forever with unlimited generations. Upgrade to Pro for Tools 3–6 and Saved Vault.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2.5 shrink-0">
                <a
                  href={STRIPE_PAYMENT_LINK}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-900 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  Unlock All 6 Tools — $10/month
                </a>
                <button
                  type="button"
                  onClick={() => setCheckoutModal({ open: true })}
                  className="text-xs text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Already subscribed? Enter Access Code
                </button>
              </div>
            </section>
          )}

          {/* Mobile Quick Tool Selector Strip */}
          <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
            {TOOL_NAV_ITEMS.map((item) => {
              const active = activeTool === item.id;
              const locked = !isPro && PRO_ONLY_TOOLS.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTool(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : locked
                        ? 'bg-slate-50 text-slate-500 border-slate-200'
                        : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3" />}
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => selectTool('vault')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                activeTool === 'vault'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : !isPro
                    ? 'bg-slate-50 text-slate-500 border-slate-200'
                    : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {!isPro && <Lock className="w-3 h-3" />}
              <span>Vault {isPro ? `(${vaultItems.length})` : 'Pro'}</span>
            </button>
          </div>

          {/* Persistent Collapsible My Business Profile Bar */}
          <div className="no-print">
            <BusinessProfileBar profile={profile} onChange={handleProfileChange} />
          </div>

          {/* Contextual Workspace Header */}
          <div className="flex items-center justify-between gap-4 text-xs text-slate-500 px-1 no-print">
            <div>
              <span>Workspace</span>
              <span className="mx-1.5" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-800">{activeNavMeta.label}</span>
            </div>
            {!isPro && (
              <span className="tabular-nums">
                Free Plan (2/6 Tools) · Unlimited runs on Tools 1 & 2
              </span>
            )}
          </div>

          {/* Active Tool Viewport */}
          {activeTool === 'social' && (
            <SocialEngineTool
              profile={profile}
              onBeforeGenerate={handleBeforeGenerate}
              onGenerationSuccess={handleGenerationSuccess}
              onSaveToVault={handleSaveToVault}
            />
          )}

          {activeTool === 'review' && (
            <ReviewResponderTool
              profile={profile}
              onBeforeGenerate={handleBeforeGenerate}
              onGenerationSuccess={handleGenerationSuccess}
              onSaveToVault={handleSaveToVault}
            />
          )}

          {activeTool === 'followup' && (
            <LeadFollowUpTool
              profile={profile}
              onBeforeGenerate={handleBeforeGenerate}
              onGenerationSuccess={handleGenerationSuccess}
              onSaveToVault={handleSaveToVault}
            />
          )}

          {activeTool === 'ads' && (
            <AdOfferTool
              profile={profile}
              onBeforeGenerate={handleBeforeGenerate}
              onGenerationSuccess={handleGenerationSuccess}
              onSaveToVault={handleSaveToVault}
            />
          )}

          {activeTool === 'sop' && (
            <StaffSopTool
              profile={profile}
              onBeforeGenerate={handleBeforeGenerate}
              onGenerationSuccess={handleGenerationSuccess}
              onSaveToVault={handleSaveToVault}
            />
          )}

          {activeTool === 'prompt' && (
            <PromptArchitectTool
              profile={profile}
              onBeforeGenerate={handleBeforeGenerate}
              onGenerationSuccess={handleGenerationSuccess}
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
        </main>
      </div>

      {/* Stripe Checkout & Pro Unlock Modal */}
      <StripeModal
        isOpen={checkoutModal.open}
        lockedToolId={checkoutModal.toolId}
        lockedFeatureName={checkoutModal.featureName}
        stripePaymentLink={STRIPE_PAYMENT_LINK}
        proAccessCode={PRO_ACCESS_CODE}
        onClose={() => setCheckoutModal({ open: false })}
        onUnlockSuccess={handleUnlockSuccess}
      />
    </div>
  );
}
