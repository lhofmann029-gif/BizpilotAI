import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileText,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { BusinessProfile } from '../../types';
import { copyTextSafely } from '../../utils/clipboard';
import {
  readStorageJson,
  STORAGE_KEYS,
  writeStorageJson,
  type InvoiceDraft,
} from '../../utils/storage';

interface InvoiceGeneratorToolProps {
  profile: BusinessProfile;
  isPro: boolean;
  draftRevision?: number;
  onRequireUpgrade: (featureLabel?: string) => void;
}

interface LineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

function parseProfileServices(
  servicesText: string
): Array<{ description: string; price: number }> {
  if (!servicesText.trim()) return [];
  return servicesText
    .split(',')
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((chunk) => {
      const priceMatch = chunk.match(/\$([\d,]+(?:\.\d{1,2})?)/);
      const parsedPrice = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : 0;
      const cleanDesc = chunk.replace(/\([^)]*\)/g, '').trim() || chunk;
      return {
        description: cleanDesc,
        price: Number.isFinite(parsedPrice) ? parsedPrice : 0,
      };
    });
}

function createDefaultDates() {
  const issue = new Date().toISOString().slice(0, 10);
  const dueObj = new Date();
  dueObj.setDate(dueObj.getDate() + 14);
  return { issue, due: dueObj.toISOString().slice(0, 10) };
}

function createInitialItems(profile: BusinessProfile): LineItem[] {
  const initial = parseProfileServices(profile.servicesAndPricing);
  if (initial.length > 0) {
    return initial.slice(0, 2).map((item, idx) => ({
      id: `init-${idx}`,
      description: item.description,
      quantity: 1,
      unitPrice: item.price,
    }));
  }
  return [{ id: 'item-1', description: '', quantity: 1, unitPrice: 0 }];
}

export function InvoiceGeneratorTool({
  profile,
  isPro,
  draftRevision = 0,
  onRequireUpgrade,
}: InvoiceGeneratorToolProps) {
  const savedDraft = readStorageJson<InvoiceDraft | null>(STORAGE_KEYS.draftInvoice, null);
  const defaultDates = createDefaultDates();
  const hasMountedRef = useRef(false);

  const [docType, setDocType] = useState<'ESTIMATE' | 'INVOICE'>(
    savedDraft?.docType ?? 'ESTIMATE'
  );
  const [docNumber, setDocNumber] = useState(savedDraft?.docNumber ?? 'EST-1042');
  const [issueDate, setIssueDate] = useState(savedDraft?.issueDate ?? defaultDates.issue);
  const [dueDate, setDueDate] = useState(savedDraft?.dueDate ?? defaultDates.due);

  const [bizContact, setBizContact] = useState(
    savedDraft?.bizContact ??
      (profile.location
        ? `${profile.location} · billing@yourbusiness.com`
        : 'Phone · Email · Website')
  );
  const [clientName, setClientName] = useState(savedDraft?.clientName ?? '');
  const [clientContact, setClientContact] = useState(savedDraft?.clientContact ?? '');
  const [taxRate, setTaxRate] = useState<number>(savedDraft?.taxRate ?? 0);
  const [discountAmount, setDiscountAmount] = useState<number>(savedDraft?.discountAmount ?? 0);
  const [notes, setNotes] = useState(
    savedDraft?.notes ??
      'Thank you for your business! Accepted payments: Card, Bank Transfer, or Check.'
  );
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const quickServices = useMemo(
    () => parseProfileServices(profile.servicesAndPricing),
    [profile.servicesAndPricing]
  );

  const [items, setItems] = useState<LineItem[]>(() =>
    savedDraft?.items?.length ? savedDraft.items : createInitialItems(profile)
  );

  // Reload if backup is restored
  useEffect(() => {
    if (draftRevision === 0) return;
    const restored = readStorageJson<InvoiceDraft | null>(STORAGE_KEYS.draftInvoice, null);
    if (restored) {
      setDocType(restored.docType ?? 'ESTIMATE');
      setDocNumber(restored.docNumber ?? 'EST-1042');
      setIssueDate(restored.issueDate ?? defaultDates.issue);
      setDueDate(restored.dueDate ?? defaultDates.due);
      setBizContact(restored.bizContact ?? (profile.location || 'Phone · Email · Website'));
      setClientName(restored.clientName ?? '');
      setClientContact(restored.clientContact ?? '');
      setTaxRate(restored.taxRate ?? 0);
      setDiscountAmount(restored.discountAmount ?? 0);
      setNotes(
        restored.notes ??
          'Thank you for your business! Accepted payments: Card, Bank Transfer, or Check.'
      );
      if (restored.items?.length) setItems(restored.items);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftRevision]);

  // Auto-save every invoice/estimate field & line item on any edit
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const draftToSave: InvoiceDraft = {
      docType,
      docNumber,
      issueDate,
      dueDate,
      bizContact,
      clientName,
      clientContact,
      taxRate,
      discountAmount,
      notes,
      items,
    };
    writeStorageJson(STORAGE_KEYS.draftInvoice, draftToSave, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    docType,
    docNumber,
    issueDate,
    dueDate,
    bizContact,
    clientName,
    clientContact,
    taxRate,
    discountAmount,
    notes,
    items,
  ]);

  useEffect(() => {
    setDocNumber((prev) =>
      docType === 'INVOICE' ? prev.replace(/^EST-/, 'INV-') : prev.replace(/^INV-/, 'EST-')
    );
  }, [docType]);

  const handleResetInvoice = () => {
    const freshDates = createDefaultDates();
    setDocType('ESTIMATE');
    setDocNumber('EST-1042');
    setIssueDate(freshDates.issue);
    setDueDate(freshDates.due);
    setBizContact(profile.location || 'Phone · Email · Website');
    setClientName('');
    setClientContact('');
    setTaxRate(0);
    setDiscountAmount(0);
    setNotes('Thank you for your business! Accepted payments: Card, Bank Transfer, or Check.');
    setItems(createInitialItems(profile));
  };

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const discount = Math.min(subtotal, Math.max(0, discountAmount || 0));
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * (Math.max(0, taxRate || 0) / 100);
  const total = taxable + tax;

  const formatMoney = (value: number) =>
    value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  const addItem = (desc = '', price = 0) => {
    setItems((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: desc,
        quantity: 1,
        unitPrice: price,
      },
    ]);
  };

  const updateItem = (id: string, patch: Partial<LineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const handleCopySummary = async () => {
    setActionError(null);
    const lines = items
      .map(
        (it) =>
          `- ${it.description || 'Item / Service'} (${it.quantity} × ${formatMoney(
            it.unitPrice
          )}) = ${formatMoney(it.quantity * it.unitPrice)}`
      )
      .join('\n');
    const summary = `${docType === 'ESTIMATE' ? 'ESTIMATE / QUOTE' : 'INVOICE'} #${docNumber}\nFrom: ${
      profile.businessName || 'Your Business'
    } (${profile.location || 'Local Area'})\nFor: ${
      clientName || 'Customer'
    }\nDate: ${issueDate} · ${docType === 'ESTIMATE' ? 'Valid Until' : 'Due Date'}: ${dueDate}\n\n${lines}\n\nSubtotal: ${formatMoney(
      subtotal
    )}\nDiscount: -${formatMoney(discount)}\nTax (${taxRate}%): ${formatMoney(
      tax
    )}\nGrand Total: ${formatMoney(total)}\n\n${notes}`;
    const ok = await copyTextSafely(summary);
    if (ok) {
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 1600);
    } else {
      setActionError('Could not copy automatically on this browser. Try Print / Download PDF instead.');
    }
  };

  if (!isPro) {
    return (
      <div className="glass-card rounded-2xl p-6 sm:p-8 max-w-3xl mx-auto text-center space-y-5 animate-enter">
        <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
          <FileText className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Lock className="w-3.5 h-3.5" />
            <span>BizPilot Plus Exclusive · Tool #8</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            Instant Quote, Invoice &amp; Estimate Builder
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl mx-auto leading-relaxed">
            Create itemized estimates and invoices pre-filled with{' '}
            <strong className="text-slate-900 dark:text-white">
              {profile.businessName || 'your business'}
            </strong>
            ’s services and export a crisp printable PDF in seconds.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onRequireUpgrade('Instant Quote, Invoice & Estimate Builder')}
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl transition-all duration-200 ease-out cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Upgrade to BizPilot Plus — $10/month</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-enter">
      {/* Top Action Header */}
      <div className="glass-card rounded-xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            Quote, Invoice &amp; Estimate Builder
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Fill out the steps on the left and watch your PDF-ready document update live on the right.
          </p>
        </div>

        <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetInvoice}
            title="Start a fresh blank invoice/estimate"
            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Blank
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700/80 rounded-lg transition-all duration-200 ease-out cursor-pointer"
          >
            {copiedSummary ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Copied Summary
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Text
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Download / Print PDF
          </button>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 text-red-700 dark:text-red-200 rounded-xl px-4 py-3 text-xs no-print"
        >
          {actionError}
        </div>
      )}

      {/* Side-by-Side Live Document Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Step-by-Step Inputs */}
        <div className="xl:col-span-6 glass-card rounded-xl p-4 sm:p-6 space-y-6 no-print">
          {/* Step 1: Type & Dates */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                Step 1 · Document Type &amp; Dates
              </span>
              <div className="inline-grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-[#040b18]/80 border border-slate-200 dark:border-slate-800 rounded-lg">
                {(['ESTIMATE', 'INVOICE'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setDocType(t)}
                    className={`min-h-[40px] sm:min-h-[32px] px-3 py-1.5 text-xs font-semibold rounded-md transition-all duration-200 ease-out cursor-pointer ${
                      docType === t
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t === 'ESTIMATE' ? 'Estimate / Quote' : 'Invoice'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="inv-num"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Document #
                </label>
                <input
                  id="inv-num"
                  type="text"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-date"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Issue Date
                </label>
                <input
                  id="inv-date"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-due"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  {docType === 'ESTIMATE' ? 'Valid Until' : 'Due Date'}
                </label>
                <input
                  id="inv-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Business & Customer Info */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/80">
            <span className="block text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Step 2 · Business &amp; Client Details
            </span>

            <div>
              <label
                htmlFor="inv-biz-contact"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
              >
                Your Business Contact Line (Shown Under {profile.businessName || 'Your Business'})
              </label>
              <input
                id="inv-biz-contact"
                type="text"
                value={bizContact}
                onChange={(e) => setBizContact(e.target.value)}
                placeholder="Phone · Email · Website"
                className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inv-client-name"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Customer / Client Name
                </label>
                <input
                  id="inv-client-name"
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Enter customer or company name"
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-client-contact"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Customer Email / Address
                </label>
                <input
                  id="inv-client-contact"
                  type="text"
                  value={clientContact}
                  onChange={(e) => setClientContact(e.target.value)}
                  placeholder="client@email.com or street address"
                  className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg placeholder:text-slate-400"
                />
              </div>
            </div>
          </div>

          {/* Step 3: Line Items */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                Step 3 · Items &amp; Services
              </span>
              {quickServices.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {quickServices.map((qi, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => addItem(qi.description, qi.price)}
                      className="px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-emerald-500/20 hover:text-emerald-800 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700/70 rounded transition-all duration-200 ease-out cursor-pointer"
                    >
                      + {qi.description}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="hidden sm:grid grid-cols-12 gap-2 px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <span className="col-span-5">Description</span>
                <span className="col-span-2 text-right">Qty</span>
                <span className="col-span-2 text-right">Price ($)</span>
                <span className="col-span-2 text-right">Line Total</span>
                <span className="col-span-1" />
              </div>

              {items.map((item) => {
                const lineTotal = item.quantity * item.unitPrice;
                return (
                  <div
                    key={item.id}
                    className="grid grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      placeholder="Item or service name"
                      className="col-span-12 sm:col-span-5 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg"
                    />
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(item.id, { quantity: Math.max(0, Number(e.target.value) || 0) })
                      }
                      aria-label="Quantity"
                      className="col-span-4 sm:col-span-2 px-2.5 py-2 text-sm text-right font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={item.unitPrice}
                      onChange={(e) =>
                        updateItem(item.id, {
                          unitPrice: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      aria-label="Unit Price"
                      className="col-span-4 sm:col-span-2 px-2.5 py-2 text-sm text-right font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg tabular-nums"
                    />
                    <div className="col-span-3 sm:col-span-2 text-right text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-emerald-300 tabular-nums">
                      {formatMoney(lineTotal)}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove item"
                      className="col-span-1 min-h-[40px] sm:min-h-[32px] p-1.5 text-slate-400 hover:text-red-500 flex items-center justify-center rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => addItem('', 0)}
              className="min-h-[44px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg transition-all duration-200 ease-out cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Item / Service
            </button>
          </div>

          {/* Step 4: Tax, Discount & Terms */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/80">
            <span className="block text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              Step 4 · Tax, Discount &amp; Terms
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="inv-tax"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Tax (%)
                </label>
                <input
                  id="inv-tax"
                  type="number"
                  min={0}
                  max={50}
                  step="0.1"
                  value={taxRate}
                  onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="inv-discount"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
                >
                  Discount ($)
                </label>
                <input
                  id="inv-discount"
                  type="number"
                  min={0}
                  step="any"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="inv-notes"
                className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1"
              >
                Notes / Payment Instructions
              </label>
              <textarea
                id="inv-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#040b18]/80 border border-slate-300 dark:border-slate-700/80 rounded-lg resize-none"
              />
            </div>
          </div>
        </div>

        {/* Right: Crisp White Paper Live Preview (Print-ready) */}
        <div className="xl:col-span-6">
          <article className="print-invoice-paper bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-emerald-600">
                  {docType === 'ESTIMATE' ? 'ESTIMATE / QUOTE' : 'INVOICE'}
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
                  {profile.businessName || 'Your Business Name'}
                </h3>
                {profile.industry && (
                  <p className="text-xs font-medium text-slate-500 mt-0.5">{profile.industry}</p>
                )}
                <p className="text-xs text-slate-600 mt-1">{bizContact}</p>
              </div>

              <div className="text-left sm:text-right space-y-1">
                <div className="text-sm font-mono font-bold text-slate-900">{docNumber}</div>
                <div className="text-xs text-slate-500 tabular-nums">
                  Issued: <span className="font-medium text-slate-700">{issueDate}</span>
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {docType === 'ESTIMATE' ? 'Valid Until' : 'Due Date'}:{' '}
                  <span className="font-medium text-slate-700">{dueDate}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Prepared For
                </div>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  {clientName || 'Customer Name'}
                </div>
                {clientContact && (
                  <div className="text-xs text-slate-600 mt-0.5">{clientContact}</div>
                )}
              </div>
              <div className="sm:text-right">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {docType === 'ESTIMATE' ? 'Estimated Total' : 'Amount Due'}
                </div>
                <div className="text-2xl font-extrabold font-mono text-emerald-600 mt-0.5 tabular-nums">
                  {formatMoney(total)}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-200 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-3">Description</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Rate</th>
                    <th className="py-2 pl-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-3 font-medium text-slate-800">
                        {item.description || 'Service / Product'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums">
                        {formatMoney(item.unitPrice)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatMoney(item.quantity * item.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-5 pt-4 border-t border-slate-200">
              <div className="max-w-xs text-xs text-slate-500 leading-relaxed">
                <span className="font-semibold text-slate-700">Terms: </span>
                {notes}
              </div>

              <div className="w-full sm:w-56 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatMoney(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">-{formatMoney(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({taxRate}%)</span>
                  <span className="font-mono tabular-nums">{formatMoney(tax)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums">{formatMoney(total)}</span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
