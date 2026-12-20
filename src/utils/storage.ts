import type { AppSettings, MultiBrandState, SavedVaultItem, ToolId } from '../types';

export const STORAGE_KEYS = {
  profileLegacy: 'bizpilot_universal_setup_v1',
  multiBrands: 'bizpilot_brands_v2',
  settings: 'bizpilot_settings_v1',
  vault: 'bizpilot_saved_vault_v1',
  creditsRemaining: 'creditsRemaining',
  creditResetMonth: 'creditResetMonth',
  isPro: 'bizpilot_pro_unlocked_v1',
  activeTool: 'bizpilot_active_tool_v1',
  draftFlyer: 'bizpilot_draft_flyer_v1',
  draftInvoice: 'bizpilot_draft_invoice_v1',
  draftPromoQr: 'bizpilot_draft_promo_qr_v1',
  draftPricing: 'bizpilot_draft_pricing_v1',
  isSampleMode: 'bizpilot_sample_mode_v1',
  subscriberEmail: 'bizpilot_subscriber_email_v1',
  pendingPaid: 'bizpilot_pending_paid_v1',
} as const;

export const SAVED_EVENT_NAME = 'bizpilot:saved';

export interface PosterImageLayer {
  id: string;
  name: string;
  dataUrl: string;
  xRatio: number;
  yRatio: number;
  widthRatio: number;
  aspectRatio: number;
  rotation: number;
  rounded: boolean;
  shadow: boolean;
  border: boolean;
}

export interface FlyerCustomColors {
  enabled: boolean;
  backgroundColor: string;
  accentColor: string;
  textColor: string;
}

export interface FlyerDraft {
  format: 'post' | 'story' | 'flyer';
  template: 'editorial' | 'brutalist' | 'glass' | 'arch' | 'split' | 'luxury' | 'poster';
  presetId: string;
  badgeText: string;
  headline: string;
  subheadline: string;
  bulletsText: string;
  ctaText: string;
  footerContact: string;
  photoDataUrl?: string | null;
  photoName?: string | null;
  artworkSeed?: number;
  layers?: PosterImageLayer[];
  customColors?: FlyerCustomColors;
  extractedSwatches?: string[];
}

export interface InvoiceDraftItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface InvoiceDraft {
  docType: 'ESTIMATE' | 'INVOICE';
  docNumber: string;
  issueDate: string;
  dueDate: string;
  bizContact: string;
  clientName: string;
  clientContact: string;
  taxRate: number;
  discountAmount: number;
  notes: string;
  items: InvoiceDraftItem[];
}

export interface PromoQrDraft {
  campaignGoal: string;
  offerDetail: string;
  bookingUrl: string;
}

export interface PricingDraft {
  serviceName: string;
  directCost: number;
  hoursRequired: number;
  hourlyRate: number;
  desiredMargin: number;
}

export interface BizPilotBackupPayload {
  version: 1;
  exportedAt: string;
  brandState: MultiBrandState;
  isPro: boolean;
  creditsRemaining: number;
  creditResetMonth: string;
  settings: AppSettings;
  vaultItems: SavedVaultItem[];
  activeTool?: ToolId;
  drafts?: {
    flyer?: Record<string, FlyerDraft> | FlyerDraft | null;
    invoice?: InvoiceDraft | null;
    promoQr?: PromoQrDraft | null;
    pricing?: PricingDraft | null;
  };
}

export function notifySaved(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SAVED_EVENT_NAME, { detail: { at: Date.now() } }));
  }
}

export function writeStorageJson(key: string, value: unknown, emitSaved = true): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (emitSaved) notifySaved();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function writeStorageString(key: string, value: string, emitSaved = true): void {
  try {
    localStorage.setItem(key, value);
    if (emitSaved) notifySaved();
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function buildFullBackupObject(params: {
  brandState: MultiBrandState;
  isPro: boolean;
  creditsRemaining: number;
  creditResetMonth: string;
  settings: AppSettings;
  vaultItems: SavedVaultItem[];
  activeTool: ToolId;
}): BizPilotBackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    brandState: params.brandState,
    isPro: params.isPro,
    creditsRemaining: params.creditsRemaining,
    creditResetMonth: params.creditResetMonth,
    settings: params.settings,
    vaultItems: params.vaultItems,
    activeTool: params.activeTool,
    drafts: {
      flyer: readStorageJson<Record<string, FlyerDraft> | FlyerDraft | null>(
        STORAGE_KEYS.draftFlyer,
        null
      ),
      invoice: readStorageJson<InvoiceDraft | null>(STORAGE_KEYS.draftInvoice, null),
      promoQr: readStorageJson<PromoQrDraft | null>(STORAGE_KEYS.draftPromoQr, null),
      pricing: readStorageJson<PricingDraft | null>(STORAGE_KEYS.draftPricing, null),
    },
  };
}

export function parseAndValidateBackup(rawText: string): BizPilotBackupPayload {
  const parsed = JSON.parse(rawText) as Partial<BizPilotBackupPayload>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file is not a valid JSON object.');
  }
  if (!parsed.brandState || !Array.isArray(parsed.brandState.profiles)) {
    throw new Error('Backup file is missing BizPilot business profile data.');
  }

  return {
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    brandState: {
      profiles: parsed.brandState.profiles.slice(0, 3),
      activeIndex: Math.min(2, Math.max(0, Number(parsed.brandState.activeIndex) || 0)),
    },
    isPro: Boolean(parsed.isPro),
    creditsRemaining: Math.max(0, Math.min(5, Number(parsed.creditsRemaining ?? 5))),
    creditResetMonth:
      typeof parsed.creditResetMonth === 'string' && parsed.creditResetMonth
        ? parsed.creditResetMonth
        : new Date().toISOString().slice(0, 7),
    settings: {
      theme: parsed.settings?.theme === 'light' ? 'light' : 'dark',
      cursorContrailEnabled:
        typeof parsed.settings?.cursorContrailEnabled === 'boolean'
          ? parsed.settings.cursorContrailEnabled
          : true,
    },
    vaultItems: Array.isArray(parsed.vaultItems) ? parsed.vaultItems : [],
    activeTool: parsed.activeTool,
    drafts: parsed.drafts,
  };
}

export interface AccountLocalSnapshot {
  brandState: MultiBrandState;
  isPro: boolean;
  creditsRemaining: number;
  creditResetMonth: string;
  settings: AppSettings;
  vaultItems: SavedVaultItem[];
  activeTool: ToolId;
  isSampleMode: boolean;
  draftFlyer?: FlyerDraft | null;
  draftInvoice?: InvoiceDraft | null;
  draftPromoQr?: PromoQrDraft | null;
  draftPricing?: PricingDraft | null;
  updatedAt: string;
}

export function getAccountSnapshotKey(uid: string): string {
  const safeUid = String(uid || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return `bizpilot_acct_${safeUid}_v1`;
}

export function saveAccountLocalSnapshot(uid: string, snapshot: AccountLocalSnapshot): void {
  if (!uid) return;
  try {
    localStorage.setItem(getAccountSnapshotKey(uid), JSON.stringify(snapshot));
  } catch {
    // Retry without potentially large base64 poster images if quota is exceeded
    try {
      const compact: AccountLocalSnapshot = {
        ...snapshot,
        draftFlyer: snapshot.draftFlyer
          ? { ...snapshot.draftFlyer, photoDataUrl: null, layers: [] }
          : null,
      };
      localStorage.setItem(getAccountSnapshotKey(uid), JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }
}

export function loadAccountLocalSnapshot(uid: string): AccountLocalSnapshot | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(getAccountSnapshotKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AccountLocalSnapshot>;
    if (!parsed || typeof parsed !== 'object' || !parsed.brandState) return null;
    return parsed as AccountLocalSnapshot;
  } catch {
    return null;
  }
}
