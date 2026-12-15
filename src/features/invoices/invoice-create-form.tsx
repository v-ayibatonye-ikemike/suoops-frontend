"use client";

import { useState, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/client";
import type { components } from "@/api/types";
import { Button } from "@/components/ui/button";
import {
  useCreateInvoice,
  type InvoiceLineInput,
  type InvoiceCreatePayload,
} from "./use-create-invoice";
import { useInvoiceQuota } from "./use-invoice-quota";
import { parseFeatureGateError } from "@/lib/feature-gate";
import { PlanSelectionModal } from "../settings/plan-selection-modal";
import { InvoiceDescriptionHelper } from "./invoice-description-helper";
import type { InterpretedInvoice } from "./invoice-interpretation";

// Components
import { WhatsAppTip } from "./whatsapp-tip";
import { RevenueFields } from "./revenue-fields";
import { InvoiceLineItems, type LineDraft } from "./invoice-line-items";
import { InternationalCalculator } from "./international-pricing";
import { InvoiceFormMessages } from "./invoice-form-messages";
import type { AssistantInvoiceDraft } from "@/api/web-assistant";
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

export function InvoiceCreateForm({
  initialDraft, embedded = false,
}: { initialDraft?: AssistantInvoiceDraft; embedded?: boolean }) {
  // Customer Fields
  const [customerName, setCustomerName] = useState(initialDraft?.customer_name ?? "");
  const [customerPhone, setCustomerPhone] = useState(initialDraft?.customer_phone ?? "");
  const [customerEmail, setCustomerEmail] = useState(initialDraft?.customer_email ?? "");

  // Shared Fields
  const { data: user } = useQuery({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<components["schemas"]["UserOut"]>("/users/me")).data,
  });
  const enabled = user?.usdt_invoice_enabled === true;
  const [currency, setCurrency] = useState<"NGN" | "USD" | "USDT">(initialDraft?.currency ?? "NGN");
  const fixed = currency === "USDT";
  const [dueDate, setDueDate] = useState("");
  const [lines, setLines] = useState<LineDraft[]>(() =>
    initialDraft?.lines.length
      ? initialDraft.lines.map((line) => ({ ...line, id: makeId() }))
      : [emptyLine()],
  );
  const [reviewingDraft, setReviewingDraft] = useState(Boolean(initialDraft));
  const [helperKey, setHelperKey] = useState(0);

  // UI State
  const [lastPdfUrl, setLastPdfUrl] = useState<string | null>(null);
  const [lastInvoice, setLastInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showBankDetailsError, setShowBankDetailsError] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [currentPlan, setCurrentPlan] = useState<string>("FREE");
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
    setCurrency("NGN");
    setDueDate("");
    setLines([emptyLine()]);
    setShowBankDetailsError(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return; // a submit is already in flight
    setError(null);
    setShowBankDetailsError(false);
    setLastPdfUrl(null);
    setLastInvoice(null);
    if (!customerName.trim()) {
      setError("Customer name is required.");
      return;
    }

    if (fixed && !enabled) {
      setError("USDT invoices are unavailable. Select NGN or USD.");
      return;
    }
    if (fixed && lines.some(line => !Number.isSafeInteger(line.unit_price))) {
      setError("Enter a valid USDT price with at most two decimal places.");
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

    const total = preparedLines.reduce((sum, line) => sum + line.quantity * Number(line.unit_price), 0);
    if (fixed && !Number.isSafeInteger(total * 10_000)) {
      setError("USDT total is too large.");
      return;
    }
    const parsedAmount = fixed ? total : Math.round(total * 100) / 100;
    if (fixed && parsedAmount < 100) {
      setError("The minimum invoice total is 1.00 USDT.");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("A positive invoice amount is required.");
      return;
    }

    try {
      const payload: InvoiceCreatePayload = {
        invoice_type: "revenue",
        amount: parsedAmount,
        currency,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || undefined,
        customer_email: customerEmail.trim() || undefined,
        due_date: dueDate || undefined,
        lines: preparedLines,
      };

      submittingRef.current = true;
      const invoice = await mutation.mutateAsync(payload);
      setLastPdfUrl(invoice.pdf_url ?? null);
      setLastInvoice(invoice);
      resetForm();
    } catch (submitError) {
      console.error(submitError);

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
        const composed = [
          gate.message,
          gate.currentCount != null && gate.limit != null
            ? `You have used ${gate.currentCount} of ${gate.limit}.`
            : null,
          "Top up your wallet to keep creating manual invoices.",
        ]
          .filter(Boolean)
          .join(" ");
        setQuotaError(composed);
        setCurrentPlan(gate.currentPlan || currentPlan);
        setUpgradeUrl(gate.upgradeUrl || "/dashboard/billing/purchase");
        setShowUpgradeModal(true);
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
      
      // Network error
      if (submitError instanceof Error && submitError.message.includes("Network")) {
        setError("Connection error. Please check your internet and try again.");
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

  return (
    <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
      {reviewingDraft && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Prepared from your request. Review the customer, currency and items.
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
      {!embedded && !reviewingDraft && <WhatsAppTip />}

      {/* Currency Selector */}
      <div className="space-y-1">
        <label className="text-sm font-medium text-brand-text">
          Invoice Currency
        </label>
        <div className="flex flex-wrap gap-2">
          {(["NGN", "USD", "USDT"] as const).filter(c => c !== "USDT" || enabled).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={currency === c}
              onClick={() => {
                if (fixed !== (c === "USDT")) {
                  setLines(lines.map(line => ({ ...line, unit_price: 0, usdtInput: undefined, product_id: null })));
                }
                setCurrency(c);
              }}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                currency === c
                  ? "border-brand-jade bg-brand-jade text-white shadow-sm"
                  : "border-brand-border bg-white text-brand-text hover:border-brand-jade/40"
              }`}
            >
              {c === "NGN" ? "🇳🇬 NGN (₦)" : c === "USD" ? "🇺🇸 USD ($)" : "USDT"}
            </button>
          ))}
        </div>
        <p className="text-xs text-brand-textMuted">
          {fixed ? "Enter up to two decimal places. The buyer sends exactly the total on Ethereum. Your protection fee is deducted after conversion to NGN."
            : "Changing currency does not convert prices. Review before sending."}
        </p>
      </div>

      {!fixed && <InvoiceDescriptionHelper key={helperKey} currency={currency} onApply={applyInterpretedDraft} />}
      <RevenueFields
        customerName={customerName}
        customerPhone={customerPhone}
        customerEmail={customerEmail}
        onCustomerNameChange={setCustomerName}
        onCustomerPhoneChange={setCustomerPhone}
        onCustomerEmailChange={setCustomerEmail}
      />

      {/* Line Items with Inventory Product Picker (free for all — flat 3% model) */}
      <InvoiceLineItems
        lines={lines}
        onUpdateLine={updateLine}
        onRemoveLine={removeLine}
        onAddLine={addLine}
        showProductPicker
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
          min={new Date().toISOString().split("T")[0]}
          className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text shadow-sm transition focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 sm:w-48"
        />
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={
          mutation.isPending ||
          quotaLoading ||
          (quota && !quota.can_create)
        }
        className="w-full sm:w-fit"
      >
        {mutation.isPending
          ? "Creating..."
          : quota && !quota.can_create
          ? "Limit Reached"
          : customerPhone.trim() || customerEmail.trim()
          ? "Create invoice & send for payment"
          : "Create invoice"}
      </Button>

      {/* Bank Details Error - Special Treatment */}
      {showBankDetailsError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">
            🏦 Bank Details Required
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Please add your bank account details before creating invoices. 
            Your customers need to know where to send payment!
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
        quota={quota}
        error={error}
        quotaErrorMessage={quotaError}
        lastPdfUrl={lastPdfUrl}
        lastInvoice={lastInvoice}
        upgradeUrl={upgradeUrl}
        onShowUpgradeModal={() => setShowUpgradeModal(true)}
      />

      {/* Upgrade Modal */}
      <PlanSelectionModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        currentPlan={currentPlan}
      />
    </form>
  );
}
