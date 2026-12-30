"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { FeaturePreview } from "@/components/feature-preview";
import { InvoiceCapacity } from "@/features/settings/collection-capacity";
import {
  useCreateInvoice,
  type InvoiceLineInput,
  type InvoiceCreatePayload,
} from "./use-create-invoice";
import { useInvoiceQuota } from "./use-invoice-quota";
import { parseFeatureGateError } from "@/lib/feature-gate";
import { manualInvoiceFee, MIN_SALE_NAIRA, invoiceRateLabels, onlineInvoiceFeeKobo } from "@/constants/pricing";
import { InvoiceDescriptionHelper } from "./invoice-description-helper";
import type { InterpretedInvoice } from "./invoice-interpretation";

// Components
import { RevenueFields } from "./revenue-fields";
import { InvoiceLineItems, type LineDraft } from "./invoice-line-items";
import { InternationalCalculator } from "./international-pricing";
import { InvoiceFormMessages } from "./invoice-form-messages";
import type { AssistantInvoiceDraft } from "@/api/web-assistant";
import type { StorefrontRequest } from "@/api/storefront-requests";
import { RequestPhoto } from "@/features/storefront/reference-photo";
import type { Invoice } from "./use-invoices";

const makeId = () => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2, 9);
};

const emptyLine = (): LineDraft => ({
  id: makeId(),
  description: "",
  quantity: 1,
  unit_price: 0,
});

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN" });

export function InvoiceCreateForm({
  initialDraft: draft, storefrontRequest, embedded = false,
}: { initialDraft?: AssistantInvoiceDraft; storefrontRequest?: StorefrontRequest; embedded?: boolean }) {
  const initialDraft = storefrontRequest ? { ...storefrontRequest, currency: "NGN" as const } : draft;
  // Customer Fields
  const [customerName, setCustomerName] = useState(initialDraft?.customer_name ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialDraft?.customer_phone ?? "");
  const [customerEmail, setCustomerEmail] = useState(initialDraft?.customer_email ?? "");

  // Shared Fields
  const currency = "NGN";
  const [dueDate, setDueDate] = useState("");
  const [lines, setLines] = useState<LineDraft[]>(() =>
    initialDraft?.currency === currency && initialDraft.lines.length
      ? initialDraft.lines.map((line) => ({ ...line, id: makeId() }))
      : [emptyLine()],
  );
  const [reviewingDraft, setReviewingDraft] = useState(Boolean(initialDraft));
  // Orders the seller logged from a DM or call: they typed the contact details and need a payment link.
  const loggedOrder = storefrontRequest?.source === "seller";
  const requestChannel = storefrontRequest
    ? [storefrontRequest.has_phone && "WhatsApp", storefrontRequest.has_email && "email"].filter(Boolean).join(" and ")
    : "";
  const sendsInvoice = Boolean(storefrontRequest) || Boolean(customerPhone.trim() || customerEmail.trim());
  const [askDeposit, setAskDeposit] = useState(false);
  const [deposit, setDeposit] = useState("");
  const [helperKey, setHelperKey] = useState(0);

  // UI State
  const [lastPdfUrl, setLastPdfUrl] = useState<string | null>(null);
  const [lastInvoice, setLastInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showBankDetailsError, setShowBankDetailsError] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [upgradeUrl, setUpgradeUrl] = useState<string | null>(null);

  const mutation = useCreateInvoice();
  // Synchronous double-submit guard. `mutation.isPending` only disables the
  // button on the NEXT React render, so a fast double-tap (or a laggy device
  // while the app is under stress) can fire two submits and create duplicate
  // invoices. This ref blocks the second submit immediately, in the same tick.
  const submittingRef = useRef(false);
  const {
    data: quota,
    isLoading: quotaLoading,
  } = useInvoiceQuota();

  function updateLine(id: string, patch: Partial<LineDraft>) {
    setLines((current) =>
      current.map((line) => (line.id === id ? { ...line, ...patch } : line))
    );
  }

  function removeLine(id: string) {
    setLines((current) =>
      current.length === 1 ? current : current.filter((line) => line.id !== id)
    );
  }

  function addLine() {
    setLines((current) => [...current, emptyLine()]);
  }

  function applyInterpretedDraft(draft: InterpretedInvoice["draft"]) {
    if (draft.currency !== currency) return;
    setCustomerName((current) => current.trim() ? current : draft.customer_name ?? current);
    setCustomerPhone((current) => current.trim() ? current : draft.customer_phone ?? current);
    setCustomerEmail((current) => current.trim() ? current : draft.customer_email ?? current);
    setDueDate((current) => current || draft.due_date || "");
    setLines((current) => {
      const untouched = current.length === 1 && !current[0].description.trim()
        && current[0].unit_price === 0 && current[0].quantity === 1;
      if (!untouched || !draft.lines.length) return current;
      return draft.lines.map((line) => ({
        id: makeId(),
        description: line.description ?? "",
        quantity: line.quantity,
        unit_price: line.unit_price === null ? 0 : Number(line.unit_price),
      }));
    });
    setReviewingDraft(true);
  }

  function resetForm() {
    setHelperKey((current) => current + 1);
    setReviewingDraft(false);
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setDueDate("");
    setLines([emptyLine()]);
    setShowBankDetailsError(false);
  }

  const previewKobo = lines.reduce((sum, item) => {
    const price = Math.round(item.unit_price * 100);
    if (price <= 0 || price / 100 !== item.unit_price || !Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
      return NaN;
    }
    return sum + price * item.quantity;
  }, 0);
  const online = quota?.online_invoice_billing === true;
  const conversionBlocked = storefrontRequest && online && !loggedOrder;
  const paid = quota?.paid_this_month;
  const fee = Number.isSafeInteger(previewKobo) && previewKobo >= MIN_SALE_NAIRA * 100
    ? (online ? onlineInvoiceFeeKobo(previewKobo, paid) / 100 : manualInvoiceFee(previewKobo / 100, paid)) : null;
  const needsTopUp = !online && (quota?.can_create === false || (fee !== null && quota?.wallet_balance_kobo != null
    && quota.wallet_balance_kobo < Math.round(fee * 100)));

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || needsTopUp || quotaLoading || conversionBlocked || (storefrontRequest && lastInvoice)) return;
    setQuotaError(null);
    setError(null);
    setShowBankDetailsError(false);
    setLastPdfUrl(null);
    setLastInvoice(null);
    if (!customerName.trim()) {
      setError("Customer name is required.");
      return;
    }

    const preparedLines = lines.map<InvoiceLineInput>((line) => ({
      description: line.description.trim() || "Item",
      quantity: line.quantity,
      unit_price: line.unit_price,
      product_id: line.product_id ?? null,
    }));

    if (preparedLines.some((line) => !Number.isSafeInteger(line.quantity) || line.quantity <= 0)) {
      setError("Each item's quantity must be a positive whole number.");
      return;
    }

    if (preparedLines.some((line) => !Number.isFinite(Number(line.unit_price)) || Number(line.unit_price) <= 0)) {
      setError("Each item's price must be greater than 0. Remove the item or set a price.");
      return;
    }

    let totalKobo = 0;
    for (const [index, item] of preparedLines.entries()) {
      const price = Number(item.unit_price);
      const unitKobo = Math.round(price * 100);
      if (unitKobo / 100 !== price) {
        setError(`Item ${index + 1}: enter a naira price with at most two decimal places.`);
        return;
      }
      totalKobo += unitKobo * item.quantity;
      if (!Number.isSafeInteger(totalKobo)) {
        setError(`Item ${index + 1}: the invoice total is too large. Check the price and quantity.`);
        return;
      }
    }
    const parsedAmount = totalKobo / 100;
    if (parsedAmount > 0 && parsedAmount < MIN_SALE_NAIRA) {
      setError(`Minimum invoice amount is ₦${MIN_SALE_NAIRA}.`);
      return;
    }
    if (totalKobo <= 0 || Math.round(parsedAmount * 100) !== totalKobo) {
      setError("Enter a positive total that can be represented in whole kobo.");
      return;
    }
    const depositAmount = storefrontRequest && askDeposit ? Number(deposit) : null;
    if (depositAmount !== null && (
      !Number.isFinite(depositAmount) || Math.round(depositAmount * 100) / 100 !== depositAmount
      || depositAmount < MIN_SALE_NAIRA || depositAmount > parsedAmount - MIN_SALE_NAIRA
    )) {
      setError(`The deposit and the balance must each be at least ₦${MIN_SALE_NAIRA}.`);
      return;
    }

    try {
      const payload: InvoiceCreatePayload = {
        ...(storefrontRequest && { storefront_request_id: storefrontRequest.id }),
        ...(depositAmount !== null && { deposit_amount: depositAmount }),
        invoice_type: "revenue",
        amount: parsedAmount,
        currency,
        customer_name: customerName.trim(),
        ...(!storefrontRequest && {
          customer_phone: customerPhone.trim() || undefined,
          customer_email: customerEmail.trim() || undefined,
        }),
        due_date: dueDate || undefined,
        lines: preparedLines,
      };

      submittingRef.current = true;
      const invoice = await mutation.mutateAsync(payload);
      setLastPdfUrl(invoice.pdf_url ?? null);
      setLastInvoice(invoice);
      resetForm();
    } catch (submitError) {

      // Handle feature gate errors (403) and invoice errors (400)
      // First check for enriched error from use-create-invoice mutation
      const enrichedGate = (submitError as { featureGate?: ReturnType<typeof parseFeatureGateError> })?.featureGate;
      const gate = enrichedGate || parseFeatureGateError(submitError);
      
      // Handle missing bank details error with special UI
      if (gate?.type === "missing_bank_details") {
        setShowBankDetailsError(true);
        setError(null);
        return;
      }
      
      setShowBankDetailsError(false);
      
      if (gate?.type === "invoice_limit") {
        setQuotaError("Top up your wallet to cover the invoice fee.");
        setUpgradeUrl(gate.upgradeUrl || "/dashboard/billing/purchase");
        return;
      }

      // Fallback - try to extract specific error message from response
      const errorData = (submitError as { response?: { data?: { detail?: unknown } } })?.response?.data;
      // Any other structured backend error the parser understood (e.g. empty
      // wallet "invoice_wallet_empty", validation messages). The parser already
      // pulled the human message out of an object `detail`, so show it — this is
      // the fix for the previously-silent "wallet too low" failure.
      if (gate?.message) {
        setError(gate.message);
        return;
      }
      // detail may be a plain string OR FastAPI's 422 array of {msg}. Handle both.
      if (typeof errorData?.detail === "string") {
        setError(errorData.detail);
        return;
      }
      if (Array.isArray(errorData?.detail)) {
        const msg = errorData.detail
          .map((d) => (d && typeof d === "object" && "msg" in d ? String((d as { msg: unknown }).msg) : String(d)))
          .filter(Boolean)
          .join(" ");
        if (msg) {
          setError(msg);
          return;
        }
      }
      
      if (submitError instanceof Error && /network|timeout|timed out|failed to fetch/i.test(submitError.message)) {
        setError("We couldn’t confirm whether this invoice was saved. Check invoice history before trying again to avoid a duplicate.");
        return;
      }

      // Generic fallback with helpful guidance
      setError(
        "Unable to create invoice. Please check that all fields are filled correctly. " +
        "If the problem persists, try refreshing the page."
      );
    } finally {
      submittingRef.current = false;
    }
  }

  if (storefrontRequest && lastInvoice) {
    return <InvoiceFormMessages invoiceType="revenue" error={null} quotaErrorMessage={null}
      lastPdfUrl={lastPdfUrl} lastInvoice={lastInvoice} upgradeUrl={null} />;
  }
  if (conversionBlocked) return <p role="alert">Online payments are enabled. Ask the buyer to check out online instead.</p>;

  return (
    <form className="flex min-w-0 flex-col gap-5" onSubmit={handleSubmit} aria-busy={mutation.isPending}>
      <fieldset disabled={mutation.isPending} className="flex min-w-0 flex-col gap-5">
      {reviewingDraft && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Prepared from your request. Review the customer, items and naira prices.
          Nothing has been saved or sent.
        </p>
      )}
      {/* Header */}
      {!embedded && <div className="space-y-2">
        <h2 className="text-[22px] font-semibold text-brand-text">
          Create an invoice
        </h2>
        <p className="text-sm text-brand-textMuted">
          Describe it below, or enter the details yourself.
        </p>
      </div>}

      {/* WhatsApp Tip */}
      {storefrontRequest?.has_photo && <RequestPhoto id={storefrontRequest.id} />}
      {storefrontRequest?.fulfilment_method === "pickup" && <p className="text-sm">Buyer will pick up this order.</p>}
      {storefrontRequest?.needed_by && (
        <p className="text-sm">Needed by {new Date(storefrontRequest.needed_by).toLocaleString("en-NG", {
          weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
        })}</p>
      )}
      {storefrontRequest?.fulfilment_method === "delivery" && (
        <p className="whitespace-pre-line break-words text-sm">
          {loggedOrder ? `Delivery to ${storefrontRequest.delivery_address ?? storefrontRequest.delivery_area ?? "the customer"}.`
            : <>{storefrontRequest.delivery_area ? `Delivery area: ${storefrontRequest.delivery_area}` : "Delivery requested"}. The full address appears after you send the invoice.</>}
        </p>
      )}

      <p className="text-sm text-brand-textMuted">
        {loggedOrder ? "Check the items and prices you agreed. Add any delivery charge as a separate item."
          : storefrontRequest ? "Confirm stock and prices. Add any agreed delivery charge as a separate item before sending this manual invoice."
          : "Enter prices in naira (₦). Customers choose an available payment method at checkout."}
      </p>
      {storefrontRequest && <fieldset className="space-y-2 rounded-lg border border-brand-border p-3 text-sm">
        <label className="flex min-h-11 items-center gap-2 font-medium">
          <input type="checkbox" checked={askDeposit} onChange={event => setAskDeposit(event.target.checked)} />
          Ask for a deposit first
        </label>
        {askDeposit && <>
          <label htmlFor="request-deposit" className="block text-xs font-medium">Deposit amount (₦)</label>
          <input id="request-deposit" inputMode="decimal" value={deposit} onChange={event => setDeposit(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-brand-border px-3" />
          <p className="text-brand-textMuted">
            The buyer pays this deposit now. After you record it, send the balance invoice from Orders in progress.
            Each invoice has the normal invoice fee.
          </p>
        </>}
      </fieldset>}
      {reviewingDraft && initialDraft?.currency === "USD" && (
        <p role="alert">Dollar prices were not converted. Enter the items and their naira prices below.</p>
      )}

      <InvoiceDescriptionHelper key={helperKey} currency={currency} onApply={applyInterpretedDraft} />
      <section className="space-y-3">
      <h3 className="text-base font-semibold text-brand-text">Customer details</h3>
      <RevenueFields
        customerName={customerName}
        customerPhone={customerPhone}
        customerEmail={customerEmail}
        onCustomerNameChange={setCustomerName}
        onCustomerPhoneChange={setCustomerPhone}
        onCustomerEmailChange={setCustomerEmail}
        contactNote={loggedOrder
          ? "SuoOps sends this invoice to the phone number or email you logged with the order."
          : storefrontRequest
          ? `SuoOps sends this invoice to the buyer's ${requestChannel || "contact"} from their request. You'll see their contact details after you send it.`
          : undefined}
      />
      </section>

      {/* Line Items with Inventory Product Picker (free for all — flat 3% model) */}
      <InvoiceLineItems
        lines={lines}
        onUpdateLine={updateLine}
        onRemoveLine={removeLine}
        onAddLine={addLine}
        showProductPicker
        trackInventoryWalkthrough
        currency={currency}
      />

      {currency === "NGN" && (
        <InternationalCalculator key={`calculator-${helperKey}`} lines={lines} busy={mutation.isPending}
          onApply={price => updateLine(lines[0].id, { unit_price: price })} />
      )}

      {/* Due Date */}
      <div className="space-y-1">
        <label
          htmlFor="due-date"
          className="text-sm font-medium text-brand-text"
        >
          Due Date{" "}
          <span className="text-xs font-normal text-brand-textMuted">
            (optional — leave blank for no due date)
          </span>
        </label>
        <input
          id="due-date"
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          min={new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Lagos" }).format(new Date())}
          className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text shadow-sm transition focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 sm:w-48"
        />
      </div>

      {fee !== null && (
        <details className="rounded-2xl border border-slate-200 bg-white text-sm text-slate-900">
          <summary className="cursor-pointer rounded-2xl px-4 py-4 font-semibold text-emerald-800 focus-visible:outline-emerald-700">
            Preview invoice
          </summary>
          <article aria-label="Draft invoice" className="mx-4 space-y-5 border-t border-slate-200 py-5 tabular-nums [overflow-wrap:anywhere]">
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-600">Bill to</p>
                <p className="mt-1 text-base font-semibold">{customerName.trim() || "Add a customer"}</p>
                <p>{customerEmail.trim()}</p>
                <p>{customerPhone.trim()}</p>
              </div>
              <div className="text-slate-600">
                <p className="font-medium">Draft · Not sent</p>
                {dueDate && <p>Due {new Date(`${dueDate}T00:00:00`).toLocaleDateString("en-GB", { dateStyle: "medium" })}</p>}
              </div>
            </header>
            <ul className="divide-y divide-slate-100 border-y border-slate-200">
              {lines.map(item => (
                <li key={item.id} className="flex flex-wrap justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">{item.description.trim() || "Description required"}</p>
                    <p className="text-slate-600">{item.quantity} × {naira.format(item.unit_price)}</p>
                  </div>
                  <span className="font-semibold">{naira.format(Math.round(item.unit_price * 100) * item.quantity / 100)}</span>
                </li>
              ))}
            </ul>
            <div className="text-right">
              <p className="text-slate-600">Amount due</p>
              <p className="text-2xl font-semibold tracking-tight text-emerald-900">{naira.format(previewKobo / 100)}</p>
            </div>
          </article>
        </details>
      )}
      <section aria-label="Delivery summary" className="space-y-2 break-words rounded-xl border border-brand-border bg-brand-background p-4 text-sm text-brand-text">
        <h3 className="font-semibold">{sendsInvoice ? "Check delivery details" : "Save without sending"}</h3>
        {customerName.trim() && <p>Customer: {customerName.trim()}</p>}
        {customerPhone.trim() && <p>WhatsApp: {customerPhone.trim()}</p>}
        {customerEmail.trim() && <p>Email: {customerEmail.trim()}</p>}
        {storefrontRequest && <p>{loggedOrder ? "Sent to the contact you logged with the order."
          : <>Sent to the buyer&apos;s {requestChannel || "contact"} from their request.</>}</p>}
        {!sendsInvoice && <p>You can share the payment link after saving.</p>}
        {fee !== null && <div className="space-y-1 border-t border-brand-border pt-2 tabular-nums">
          <p>Invoice total: ₦{(previewKobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })}</p>
          {online ? <>
            <FeaturePreview feature="Online payments" />
            <p>Wallet charge: ₦0.00</p>
            <p>SuoOps fee on payment: {naira.format(fee)} ({invoiceRateLabels(paid).online}).</p>
            <p>You receive {naira.format((previewKobo - Math.round(fee * 100)) / 100)} before any separate processing fees. Payment must go through checkout.</p>
            <p>Cancelling it after you create it costs the {naira.format(manualInvoiceFee(previewKobo / 100, paid))} wallet fee.</p>
            <InvoiceCapacity amount={previewKobo} />
          </> : <>
            <p>Wallet fee: ₦{fee.toLocaleString("en-NG", { minimumFractionDigits: 2 })}</p>
            <p>You&apos;ll be charged {naira.format(fee)} when you create this invoice ({invoiceRateLabels(paid).manual}); cancelling later doesn&apos;t refund it.</p>
          </>}
          {paid != null && <p>Fee locks at creation. Already paid this month (Lagos time): {paid}.</p>}
        </div>}
      </section>
      <Button
        type="submit"
        disabled={
          mutation.isPending ||
          quotaLoading ||
          needsTopUp
        }
        className="h-auto min-h-11 w-full whitespace-normal"
      >
        {mutation.isPending
          ? "Creating..."
          : needsTopUp
          ? "Insufficient wallet balance"
          : sendsInvoice
          ? "Create invoice & send for payment"
          : "Create invoice"}
      </Button>
      </fieldset>

      {/* Bank Details Error - Special Treatment */}
      {showBankDetailsError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">
            🏦 Bank Details Required
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Add your settlement account in settings before creating invoices.
          </p>
          <div className="mt-3">
            <a
              href="/dashboard/settings"
              className="inline-flex items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-amber-700 transition"
            >
              Add Bank Details →
            </a>
          </div>
        </div>
      )}

      {/* Messages (Quota, Errors, Success) */}
      <InvoiceFormMessages
        invoiceType="revenue"
        error={error}
        quotaErrorMessage={needsTopUp ? "Top up to cover the invoice fee." : quotaError}
        lastPdfUrl={lastPdfUrl}
        lastInvoice={lastInvoice}
        upgradeUrl={upgradeUrl ?? "/dashboard/billing/purchase"}
      />
    </form>
  );
}
