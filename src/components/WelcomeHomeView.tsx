import {
  ArrowRight,
  Bookmark,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  MessageSquareQuote,
  Send,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { BusinessProfile, SavedVaultItem, ToolId } from '../types';

interface WelcomeHomeViewProps {
  profile: BusinessProfile;
  userDisplayName?: string | null;
  userEmail?: string | null;
  isGuestPreview: boolean;
  isSampleMode: boolean;
  isPro: boolean;
  creditsRemaining: number;
  monthlyFreeCredits: number;
  vaultItems: SavedVaultItem[];
  onNavigateTool: (toolId: ToolId) => void;
  onOpenBusinessSetup: () => void;
  onOpenUpgrade: () => void;
}

interface QuickActionCard {
  id: string;
  toolId: ToolId;
  title: string;
  description: string;
  icon: typeof CalendarDays;
  plusOnly?: boolean;
}

const QUICK_ACTIONS: QuickActionCard[] = [
  {
    id: 'reels',
    toolId: 'social',
    title: 'Turn a Video into Reels Hooks',
    description: 'Upload a short clip or idea for viral hooks, captions, and hashtags.',
    icon: CalendarDays,
  },
  {
    id: 'review',
    toolId: 'review',
    title: 'Reply to a Customer Review',
    description: 'Write warm, SEO-friendly replies to 5-star praise or tough feedback.',
    icon: MessageSquareQuote,
  },
  {
    id: 'pricing',
    toolId: 'pricing',
    title: 'Build a Smart Pricing Tier',
    description: 'Calculate profit margins and craft Good / Better / Best menus.',
    icon: TrendingUp,
  },
  {
    id: 'flyer',
    toolId: 'studio',
    title: 'Create a Promo Flyer & QR Code',
    description: 'Design custom posters with your photos and export print-ready PNGs.',
    icon: ImageIcon,
    plusOnly: true,
  },
  {
    id: 'invoice',
    toolId: 'invoice',
    title: 'Send a Printable Invoice',
    description: 'Build clean itemized quotes and estimates ready to save as PDF.',
    icon: FileText,
    plusOnly: true,
  },
  {
    id: 'followup',
    toolId: 'followup',
    title: 'Write a Follow-Up Message',
    description: 'Draft persuasive texts, DMs, and emails to win back quiet leads.',
    icon: Send,
  },
];

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

export function WelcomeHomeView({
  profile,
  userDisplayName,
  userEmail,
  isGuestPreview,
  isSampleMode,
  isPro,
  creditsRemaining,
  monthlyFreeCredits,
  vaultItems,
  onNavigateTool,
  onOpenBusinessSetup,
  onOpenUpgrade,
}: WelcomeHomeViewProps) {
  const emailName = userEmail ? userEmail.split('@')[0] : '';
  const hasSavedProfile =
    !isSampleMode &&
    Boolean(String(profile.businessName || '').trim()) &&
    Boolean(String(profile.industry || '').trim());

  const greetingName = !isSampleMode && String(profile.businessName || '').trim()
    ? String(profile.businessName).trim()
    : String(userDisplayName || '').trim() || emailName || 'there';

  const recentVault = vaultItems.slice(0, 2);

  return (
    <div className="space-y-6 animate-enter">
      {/* Personalized Greeting Banner */}
      <section className="glass-card rounded-2xl p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5 min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
            {isGuestPreview && isSampleMode
              ? 'Welcome to BizPilot AI!'
              : `Welcome back, ${greetingName}!`}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            {hasSavedProfile
              ? `Every AI tool below is locked onto ${profile.businessName}${profile.location ? ` in ${profile.location}` : ''}. Pick a task to get started.`
              : isGuestPreview && isSampleMode
                ? 'Explore using the sample Apex Auto Detailing business, or click Quick Business Setup to test your own details.'
                : 'Add your business details once so every reel hook, review reply, flyer, and invoice matches your brand automatically.'}
          </p>
        </div>

        <div className="shrink-0">
          {hasSavedProfile ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Business Profile Active</span>
              </span>
              <button
                type="button"
                onClick={onOpenBusinessSetup}
                className="min-h-[38px] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Edit Details
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenBusinessSetup}
              className="w-full md:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <Building2 className="w-4 h-4 shrink-0" />
              <span>Quick Business Setup</span>
            </button>
          )}
        </div>
      </section>

      {/* What Do You Want to Do Today? Quick-Start Grid */}
      <section aria-labelledby="quick-start-heading" className="space-y-3.5">
        <div className="flex items-baseline justify-between gap-3 px-0.5">
          <h2
            id="quick-start-heading"
            className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50"
          >
            What Do You Want to Do Today?
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            6 quick shortcuts
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {QUICK_ACTIONS.map((card) => {
            const Icon = card.icon;
            const showPlusHint = Boolean(card.plusOnly && !isPro);
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigateTool(card.toolId)}
                className="group glass-card rounded-2xl p-5 text-left flex flex-col justify-between gap-4 border border-slate-200 dark:border-slate-800/80 hover:border-emerald-500/50 dark:hover:border-emerald-400/50 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    {showPlusHint && (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Plus
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <span>Open tool</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Bottom Strip: Credits / Plus Status & Recent Saved Vault Items */}
      <section
        aria-label="Account status and recent saved items"
        className="glass-card rounded-2xl grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800/80 overflow-hidden"
      >
        {/* Credit / Plan Status */}
        <div className="lg:col-span-2 p-5 sm:p-6 flex flex-col justify-between gap-4">
          {isPro ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>BizPilot Plus Active</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Unlimited AI generations, Promo Flyer Studio, printable PDF invoices, and 3 brand profiles are unlocked.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold text-slate-900 dark:text-slate-50">
                  Monthly AI Credits
                </span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {creditsRemaining} / {monthlyFreeCredits}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (creditsRemaining / monthlyFreeCredits) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-3 pt-0.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Free plan · Resets monthly
                </span>
                <button
                  type="button"
                  onClick={onOpenUpgrade}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Upgrade · $10/mo</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Last 2 Saved Vault Items */}
        <div className="lg:col-span-3 p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Recent Saved Items</span>
            </h3>
            {vaultItems.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTool('vault')}
                className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
              >
                View all ({vaultItems.length})
              </button>
            )}
          </div>

          {recentVault.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed py-2">
              Your Saved Vault is empty right now. Whenever you generate reels hooks, review replies, or pricing menus you love, click Save to Vault and they will appear here.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {recentVault.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigateTool('vault')}
                  className="w-full py-2.5 first:pt-1 last:pb-0 text-left flex items-center justify-between gap-3 group cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-emerald-700 dark:group-hover:text-emerald-300 transition-colors">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>{item.category}</span>
                      {formatShortDate(item.createdAt) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatShortDate(item.createdAt)}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
