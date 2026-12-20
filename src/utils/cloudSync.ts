import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AppSettings,
  BusinessProfile,
  SavedVaultItem,
  ToolId,
  VaultCategory,
} from '../types';
import { EMPTY_PROFILE } from '../presets';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  FlyerDraft,
  InvoiceDraft,
  PricingDraft,
  PromoQrDraft,
} from './storage';

const VALID_TOOLS = new Set<ToolId>([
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

const VALID_VAULT_CATEGORIES = new Set<VaultCategory>([
  'Social Media',
  'Review Replies',
  'Lead Follow-Up',
  'Ads & Offers',
  'Staff SOPs',
  'AI Prompts',
  'Pricing & Profit',
]);

export interface CloudWorkspacePayload {
  isPro: boolean;
  creditsRemaining: number;
  creditResetMonth: string;
  activeBrandIndex: number;
  businessProfiles: BusinessProfile[];
  settings: AppSettings;
  activeTool: ToolId;
  isSampleMode: boolean;
  draftInvoice: InvoiceDraft | null;
  draftPromoQr: PromoQrDraft | null;
  draftPricing: PricingDraft | null;
  draftFlyerMeta: Omit<FlyerDraft, 'photoDataUrl' | 'layers'> | null;
}

export interface LoadedCloudState {
  exists: boolean;
  workspace: CloudWorkspacePayload | null;
  vaultItems: SavedVaultItem[];
}

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function sanitizeIdForFirestore(raw: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

export function sanitizeProfilesForCloud(profiles: BusinessProfile[]): BusinessProfile[] {
  const base = Array.isArray(profiles) && profiles.length > 0 ? profiles.slice(0, 3) : [{ ...EMPTY_PROFILE }];
  while (base.length < 3) {
    base.push({ ...EMPTY_PROFILE });
  }
  return base.map((p) => ({
    businessName: clampString(p?.businessName, 160),
    industry: clampString(p?.industry, 200),
    location: clampString(p?.location, 160),
    servicesAndPricing: clampString(p?.servicesAndPricing, 1000),
    brandTone: (['Friendly', 'Bold & Friendly', 'Professional', 'Bold', 'Witty'].includes(
      String(p?.brandTone || '')
    )
      ? p.brandTone
      : 'Friendly') as BusinessProfile['brandTone'],
  }));
}

export function stripFlyerDraftForCloud(
  draft: FlyerDraft | null | undefined
): Omit<FlyerDraft, 'photoDataUrl' | 'layers'> | null {
  if (!draft || typeof draft !== 'object') return null;
  return {
    format: draft.format ?? 'post',
    template: draft.template ?? 'editorial',
    presetId: clampString(draft.presetId || 'emerald-midnight', 60),
    badgeText: clampString(draft.badgeText, 100),
    headline: clampString(draft.headline, 200),
    subheadline: clampString(draft.subheadline, 300),
    bulletsText: clampString(draft.bulletsText, 600),
    ctaText: clampString(draft.ctaText, 100),
    footerContact: clampString(draft.footerContact, 200),
    photoName: draft.photoName ? clampString(draft.photoName, 160) : null,
    artworkSeed: typeof draft.artworkSeed === 'number' ? draft.artworkSeed : 104,
    customColors: draft.customColors
      ? {
          enabled: Boolean(draft.customColors.enabled),
          backgroundColor: clampString(draft.customColors.backgroundColor, 20),
          accentColor: clampString(draft.customColors.accentColor, 20),
          textColor: clampString(draft.customColors.textColor, 20),
        }
      : undefined,
    extractedSwatches: Array.isArray(draft.extractedSwatches)
      ? draft.extractedSwatches.slice(0, 4).map((c) => clampString(c, 20))
      : undefined,
  };
}

function sanitizeDraftObject(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  try {
    // Drop undefined values cleanly so Firestore accepts the map
    const serialized = JSON.stringify(raw);
    if (serialized.length > 60_000) return null;
    return JSON.parse(serialized) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function loadUserCloudState(uid: string): Promise<LoadedCloudState> {
  const userPath = `users/${uid}`;
  const vaultPath = `users/${uid}/vault`;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) {
      return { exists: false, workspace: null, vaultItems: [] };
    }

    const data = userSnap.data();
    const profiles = Array.isArray(data.businessProfiles)
      ? sanitizeProfilesForCloud(data.businessProfiles as BusinessProfile[])
      : sanitizeProfilesForCloud([]);

    const monthRaw = String(data.creditResetMonth || '');
    const creditResetMonth = /^[0-9]{4}-[0-9]{2}$/.test(monthRaw)
      ? monthRaw
      : new Date().toISOString().slice(0, 7);

    const activeToolRaw = String(data.activeTool || 'social') as ToolId;

    const workspace: CloudWorkspacePayload = {
      isPro: Boolean(data.isPro),
      creditsRemaining: Math.min(5, Math.max(0, Math.floor(Number(data.creditsRemaining ?? 5)))),
      creditResetMonth,
      activeBrandIndex: Math.min(2, Math.max(0, Math.floor(Number(data.activeBrandIndex ?? 0)))),
      businessProfiles: profiles,
      settings: {
        theme: data.settings?.theme === 'light' ? 'light' : 'dark',
        cursorContrailEnabled:
          typeof data.settings?.cursorContrailEnabled === 'boolean'
            ? data.settings.cursorContrailEnabled
            : true,
      },
      activeTool: VALID_TOOLS.has(activeToolRaw) ? activeToolRaw : 'social',
      isSampleMode: Boolean(data.isSampleMode),
      draftInvoice: (data.draftInvoice as InvoiceDraft | null) ?? null,
      draftPromoQr: (data.draftPromoQr as PromoQrDraft | null) ?? null,
      draftPricing: (data.draftPricing as PricingDraft | null) ?? null,
      draftFlyerMeta:
        (data.draftFlyerMeta as Omit<FlyerDraft, 'photoDataUrl' | 'layers'> | null) ?? null,
    };

    // Load user's Saved Vault items (bounded query + explicit ownerId filter matching security rules)
    let vaultItems: SavedVaultItem[] = [];
    try {
      const q = query(
        collection(db, 'users', uid, 'vault'),
        where('ownerId', '==', uid),
        limit(100)
      );
      const vaultSnap = await getDocs(q);
      vaultItems = vaultSnap.docs
        .map((d) => {
          const item = d.data();
          const catRaw = String(item.category || 'Social Media') as VaultCategory;
          return {
            id: d.id,
            category: VALID_VAULT_CATEGORIES.has(catRaw) ? catRaw : 'Social Media',
            title: String(item.title || 'Saved Item'),
            subtitle: String(item.subtitle || ''),
            content: String(item.content || ''),
            createdAt: String(item.createdAtIso || new Date().toISOString()),
            businessName: String(item.businessName || 'My Business'),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch (vaultError) {
      handleFirestoreError(vaultError, OperationType.LIST, vaultPath);
    }

    return { exists: true, workspace, vaultItems };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

export async function saveUserCloudState(
  uid: string,
  email: string | null | undefined,
  payload: CloudWorkspacePayload,
  isKnownExisting = false
): Promise<void> {
  const userPath = `users/${uid}`;
  const docRef = doc(db, 'users', uid);

  const safeCredits = Math.min(5, Math.max(0, Math.floor(Number(payload.creditsRemaining ?? 5))));
  const safeMonth = /^[0-9]{4}-[0-9]{2}$/.test(String(payload.creditResetMonth || ''))
    ? payload.creditResetMonth
    : new Date().toISOString().slice(0, 7);
  const safeBrandIdx = Math.min(2, Math.max(0, Math.floor(Number(payload.activeBrandIndex ?? 0))));
  const safeTool = VALID_TOOLS.has(payload.activeTool) ? payload.activeTool : 'social';

  const mutableFields: Record<string, unknown> = {
    email: clampString(email || '', 200),
    isPro: Boolean(payload.isPro),
    creditsRemaining: safeCredits,
    creditResetMonth: safeMonth,
    activeBrandIndex: safeBrandIdx,
    businessProfiles: sanitizeProfilesForCloud(payload.businessProfiles),
    settings: {
      theme: payload.settings?.theme === 'light' ? 'light' : 'dark',
      cursorContrailEnabled:
        typeof payload.settings?.cursorContrailEnabled === 'boolean'
          ? payload.settings.cursorContrailEnabled
          : true,
    },
    activeTool: safeTool,
    isSampleMode: Boolean(payload.isSampleMode),
    draftInvoice: sanitizeDraftObject(payload.draftInvoice),
    draftPromoQr: sanitizeDraftObject(payload.draftPromoQr),
    draftPricing: sanitizeDraftObject(payload.draftPricing),
    draftFlyerMeta: sanitizeDraftObject(stripFlyerDraftForCloud(payload.draftFlyerMeta as FlyerDraft | null)),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isKnownExisting) {
      await updateDoc(docRef, mutableFields);
      return;
    }

    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, mutableFields);
    } else {
      await setDoc(docRef, {
        uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveVaultItemToCloud(uid: string, item: SavedVaultItem): Promise<void> {
  const safeId = sanitizeIdForFirestore(item.id);
  const itemPath = `users/${uid}/vault/${safeId}`;
  const cat = VALID_VAULT_CATEGORIES.has(item.category) ? item.category : 'Social Media';

  try {
    await setDoc(doc(db, 'users', uid, 'vault', safeId), {
      ownerId: uid,
      category: cat,
      title: clampString(item.title || 'Saved Output', 200),
      subtitle: clampString(item.subtitle || '', 240),
      content: clampString(item.content || '', 20000),
      businessName: clampString(item.businessName || 'My Business', 160),
      createdAtIso: clampString(item.createdAt || new Date().toISOString(), 40),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, itemPath);
  }
}

export async function deleteVaultItemFromCloud(uid: string, itemId: string): Promise<void> {
  const safeId = sanitizeIdForFirestore(itemId);
  const itemPath = `users/${uid}/vault/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'vault', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, itemPath);
  }
}

export async function clearAllVaultItemsInCloud(uid: string, itemIds: string[]): Promise<void> {
  if (itemIds.length === 0) return;
  const vaultPath = `users/${uid}/vault`;
  try {
    const batch = writeBatch(db);
    itemIds.slice(0, 450).forEach((id) => {
      const safeId = sanitizeIdForFirestore(id);
      batch.delete(doc(db, 'users', uid, 'vault', safeId));
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, vaultPath);
  }
}
