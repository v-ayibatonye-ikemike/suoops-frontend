"use client";

import { useRef, useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { parseFeatureGateError, type FeatureGateParsed } from "@/lib/feature-gate";
import { useInvoiceQuota } from "./use-invoice-quota";
import { useCreateQuickSale } from "./use-quick-sale";
import { PlanSelectionModal } from "../settings/plan-selection-modal";
import { InvoiceLineItems, type LineDraft } from "./invoice-line-items";
import type { Invoice } from "./use-invoices";
import { manualInvoiceFee } from "@/constants/pricing";

const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "transfer", label: "Transfer" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
] as const;

type PaymentMethod = (typeof PAYMENT_METHODS)[number]["value"];

/**
 * Fast-entry form for a walk-in / in-person sale: amount, what was sold, and
 * how it was collected. No customer contact is required — the sale is
 * recorded and marked paid in one call, unlike the full invoice form which
 * bills a named customer.
 */
export function QuickSaleForm() {
  const [mode, setMode] = useState<"catalogue" | "amount">("catalogue");
  const [lines, setLines] = useState<LineDraft[]>([
    { id: "first", description: "", quantity: 1, unit_price: 0 },
  ]);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [showCustomerName, setShowCustomerName] = useState(false);
  const [customerName, setCustomerName] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [savedSale, setSavedSale] = useState<Invoice | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const [currentPlan, setCurrentPlan] = useState<string>("FREE");
  const [upgradeUrl, setUpgradeUrl] = useState<string | null>(null);

  const mutation = useCreateQuickSale();
  // Same synchronous double-submit guard used by the full invoice form — a
  // fast double-tap must not record two sales.
  const submittingRef = useRef(false);
  const operationRef = useRef<string | null>(null);
  const { data: quota, isLoading: quotaLoading } = useInvoiceQuota();
  const saleAmount = mode === "catalogue"
    ? lines.reduce((sum, line) => sum + Math.round(line.unit_price * 100) * line.quantity, 0) / 100
    : Number(amount);

  function isValidMoney(value: number) {
    return Number.isFinite(value) && value > 0 && Number.isSafeInteger(Math.round(value * 100))
      && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;
  }

  function resetForm() {
    setAmount("");
    setDescription("");
    setPaymentMethod("cash");
    setCustomerName("");
    setShowCustomerName(false);
    setLines([{ id: crypto.randomUUID(), description: "", quantity: 1, unit_price: 0 }]);
    operationRef.current = null;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;
    setError(null);
    setQuotaError(null);
    setSavedSale(null);

    if (mode === "catalogue" && lines.some((line) => (
      !line.product_id || !line.description.trim() || !Number.isSafeInteger(line.quantity)
      || line.quantity < 1 || !isValidMoney(line.unit_price)
    ))) {
      setError("Choose a catalogue item for each line, with a whole quantity and a positive price of up to two decimal places.");
      return;
    }
    if (!isValidMoney(saleAmount)) {
      setError("Enter a positive amount with up to two decimal places.");
      return;
    }

    try {
      submittingRef.current = true;
      operationRef.current ??= crypto.randomUUID();
      const invoice = await mutation.mutateAsync({
        operation_id: operationRef.current,
        amount: saleAmount,
        currency: "NGN",
        description: mode === "amount" ? description.trim() || undefined : undefined,
        lines: mode === "catalogue" ? lines.map((line) => ({
          product_id: line.product_id,
          description: line.description.trim(),
          quantity: line.quantity,
          unit_price: line.unit_price,
        })) : undefined,
        payment_method: paymentMethod,
        customer_name: customerName.trim() || undefined,
      });
      setSavedSale(invoice);
      resetForm();
    } catch (submitError) {
      console.error(submitError);
      const enrichedGate = (submitError as { featureGate?: FeatureGateParsed })?.featureGate;
      const gate = enrichedGate || parseFeatureGateError(submitError);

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

      if (gate?.message) {
        setError(gate.message);
        return;
      }

      const errorData = (submitError as { response?: { data?: { detail?: unknown } } })?.response?.data;
      if (typeof errorData?.detail === "string") {
        setError(errorData.detail);
        return;
      }

      setError("Could not confirm whether this sale was saved. Retry without changing the details, or check your saved sales first.");
    } finally {
      submittingRef.current = false;
    }
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <h2 className="text-[22px] font-semibold text-brand-text">
          Record a walk-in sale
        </h2>
        <p className="text-sm text-brand-textMuted">
          For an in-person sale that&apos;s already paid — no customer details
          needed. It&apos;s recorded and marked paid immediately.
        </p>
      </div>

      <fieldset disabled={mutation.isPending} className="contents">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Sale entry type">
        {(["catalogue", "amount"] as const).map((entryMode) => (
          <button key={entryMode} type="button" aria-pressed={mode === entryMode}
            onClick={() => setMode(entryMode)}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${mode === entryMode ? "border-brand-jade bg-brand-jade/10 text-brand-jade" : "border-brand-border"}`}>
            {entryMode === "catalogue" ? "Catalogue items" : "Amount only"}
          </button>
        ))}
      </div>

      {mode === "catalogue" ? (
        <InvoiceLineItems
          lines={lines}
          onUpdateLine={(id, patch) => setLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line))}
          onRemoveLine={(id) => setLines((current) => current.filter((line) => line.id !== id))}
          onAddLine={() => setLines((current) => [...current, { id: crypto.randomUUID(), description: "", quantity: 1, unit_price: 0 }])}
          showProductPicker
          heading="Sale items"
          subtitle="Choose saved products or services. Stock-tracked items are deducted only when the sale is saved."
          totalLabel="Sale total:"
        />
      ) : (
      <>
      <p className="text-sm text-brand-textMuted">For services or unlisted items. Amount-only sales do not update stock.</p>
      <div className="space-y-1">
        <label htmlFor="quick-sale-amount" className="text-sm font-medium text-brand-text">
          Amount (₦)
        </label>
        <input
          id="quick-sale-amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="e.g. 2000"
          className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text shadow-sm transition focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
          required
        />
      </div>

      {/* Description */}
      <div className="space-y-1">
        <label htmlFor="quick-sale-description" className="text-sm font-medium text-brand-text">
          What was sold{" "}
          <span className="text-xs font-normal text-brand-textMuted">(optional)</span>
        </label>
        <input
          id="quick-sale-description"
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Bag of rice"
          maxLength={200}
          className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text shadow-sm transition focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
        />
      </div>
      </>
      )}

      {/* Payment method */}
      <div className="space-y-1">
        <label className="text-sm font-medium text-brand-text">How was it paid?</label>
        <div className="flex flex-wrap gap-2">
          {PAYMENT_METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setPaymentMethod(m.value)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                paymentMethod === m.value
                  ? "border-brand-jade bg-brand-jade text-white shadow-sm"
                  : "border-brand-border bg-white text-brand-text hover:border-brand-jade/40"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Optional customer name */}
      {showCustomerName ? (
        <div className="space-y-1">
          <label htmlFor="quick-sale-customer" className="text-sm font-medium text-brand-text">
            Customer name{" "}
            <span className="text-xs font-normal text-brand-textMuted">(optional)</span>
          </label>
          <input
            id="quick-sale-customer"
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="e.g. regular customer's name"
            className="w-full rounded-lg border border-brand-border bg-white px-3 py-2 text-sm text-brand-text shadow-sm transition focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowCustomerName(true)}
          className="self-start text-xs font-medium text-brand-jade underline underline-offset-2 hover:text-brand-jadeHover"
        >
          + Add a customer name (optional)
        </button>
      )}
      </fieldset>

      {Number.isFinite(saleAmount) && saleAmount > 0 && (
        <p className="text-xs text-brand-textMuted">
          Wallet fee: ₦{manualInvoiceFee(saleAmount).toLocaleString("en-NG", { minimumFractionDigits: 2 })}, charged once when this sale is saved.
        </p>
      )}
      {quota && !quota.can_create && !operationRef.current && (
        <Link href="/dashboard/billing/purchase" className="text-sm font-semibold text-brand-jade underline">
          Top up wallet
        </Link>
      )}
      <Button
        type="submit"
        disabled={mutation.isPending || quotaLoading || (quota && !quota.can_create && !operationRef.current)}
        className="w-full sm:w-fit"
      >
        {mutation.isPending
          ? "Recording..."
          : quota && !quota.can_create && !operationRef.current
          ? "Top up wallet to record sale"
          : "Record sale as paid"}
      </Button>

      {error && (
        <>
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600">
          {error}
        </p>
        <Link href="/dashboard/invoices" className="text-sm font-semibold text-brand-jade underline">Check saved sales</Link>
        </>
      )}

      {quotaError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">Top up your invoice wallet</p>
          <p className="mt-1 whitespace-pre-line text-sm text-amber-800">{quotaError}</p>
          <div className="mt-3 flex flex-col flex-wrap gap-3 sm:flex-row">
            <Button
              type="button"
              onClick={() => setShowUpgradeModal(true)}
              variant="secondary"
              className="w-full sm:w-auto"
            >
              Top-up options
            </Button>
            {upgradeUrl && (
              <a
                href={upgradeUrl}
                className="inline-flex w-full items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-amber-700 sm:w-auto"
              >
                Top up wallet
              </a>
            )}
          </div>
        </div>
      )}

      {savedSale && (
        <div role="status" className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          <p>₦{Number(savedSale.amount).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} recorded and marked paid.</p>
          {savedSale.payment_review_status === "pending" && <p>Payment is recorded by your business. Platform review is pending.</p>}
          <Link className="block font-semibold underline" href={`/dashboard/invoices/${savedSale.invoice_id}`}>Open saved sale</Link>
          {savedSale.receipt_pdf_url
            ? <a className="block font-semibold underline" href={savedSale.receipt_pdf_url} target="_blank" rel="noopener noreferrer">View receipt</a>
            : <p>Your sale is saved. The receipt is not ready yet; open the saved sale to check. Do not record it again.</p>}
        </div>
      )}

      <PlanSelectionModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        currentPlan={currentPlan}
      />
    </form>
  );
}
