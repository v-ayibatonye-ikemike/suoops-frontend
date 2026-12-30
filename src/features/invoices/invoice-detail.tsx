"use client";

import { useCallback, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { FileText, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";

import { getInvoiceStatusMeta, invoiceStatusHelpText } from "./status-map";
import { formatPaidAt } from "../../utils/formatDate";
import { useInvoiceDetail, InvoiceDetail } from "./use-invoice-detail";
import { buildInvoiceShareLink } from "@/lib/share-link";
import { formatUsdt } from "@/lib/invoice-usdt";
import { getInvoiceStatusErrorMessage, useUpdateInvoiceStatus } from "./use-update-invoice-status";
import { StorefrontOrderPanel } from "./storefront-order-panel";
import { PartPayments } from "./part-payments";
import { OrderProfitCard } from "./order-profit-card";
import { ReferencePhoto } from "@/features/storefront/reference-photo";
import { InvoiceWhatsAppDelivery } from "./invoice-whatsapp-delivery";
import { CopyInvoicePdfLink } from "./copy-invoice-pdf-link";

/** Format an amount using the invoice's own currency (no conversion). */
function formatInvoiceAmount(amount: number, currency: string): string {
  if (currency === "USDT") return formatUsdt(amount);
  if (currency === "USD") {
    return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `₦${amount.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function formatIsoDate(value: string | null | undefined) {
  if (!value) {
    return "—";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString();
}

function statusToneClass(tone: string | undefined) {
  switch (tone) {
    case "success":
      return "border border-brand-statusPaidText/20 bg-brand-statusPaidBg text-brand-statusPaidText";
    case "warning":
      return "border border-brand-statusPendingText/20 bg-brand-statusPendingBg text-brand-statusPendingText";
    case "danger":
      return "bg-rose-50 text-rose-700 border border-rose-200";
    default:
      return "border border-brand-border bg-brand-background text-brand-textMuted";
  }
}

export function InvoiceDetailPanel({
  invoiceId,
}: {
  invoiceId: string | null;
}) {
  const { reviewInvoiceId, complete } = useBusinessWorkflow();
  const detailQuery = useInvoiceDetail(invoiceId);
  const mutation = useUpdateInvoiceStatus(invoiceId);
  const [linkCopied, setLinkCopied] = useState(false);
  const invoice = detailQuery.data as InvoiceDetail | undefined;
  const invoiceCurrency = invoice?.currency ?? "NGN";

  // Compute status metadata - must be called before any conditional returns
  const statusMeta = useMemo(() => {
    if (!invoice) {
      return { label: "Unknown", tone: "neutral" as const };
    }
    return getInvoiceStatusMeta(invoice);
  }, [invoice]);

  const shareLink = invoice?.invoice_id
    ? buildInvoiceShareLink(invoice.invoice_id)
    : "";

  const handleCopyLink = useCallback(async () => {
    if (
      !shareLink ||
      typeof navigator === "undefined" ||
      !navigator.clipboard
    ) {
      toast.error("Copy not supported in this environment");
      return;
    }
    try {
      await navigator.clipboard.writeText(shareLink);
      setLinkCopied(true);
      toast.success("Payment link copied");
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (copyError) {
      console.error("Failed to copy invoice link", copyError);
      toast.error("Failed to copy link");
    }
  }, [shareLink]);

  if (!invoiceId) {
    return null;
  }

  if (detailQuery.isLoading) {
    return (
      <div className="rounded-lg border border-brand-border bg-white p-6 shadow-card">
        <div className="animate-pulse space-y-4">
          <div className="h-4 w-1/3 rounded bg-brand-background" />
          <div className="h-20 w-full rounded bg-brand-background" />
        </div>
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 shadow-card">
        <p className="text-sm text-rose-800">
          Failed to load invoice details. Please refresh.
        </p>
      </div>
    );
  }

  // Type guard: after this point, invoice is defined
  if (!invoice) {
    return (
      <div className="rounded-lg border border-brand-border bg-white p-6 shadow-card">
        <p className="text-sm text-brand-textMuted">
          No invoice data available.
        </p>
      </div>
    );
  }

  const fixed = invoiceCurrency === "USDT";
  const helpText = fixed ? null : invoiceStatusHelpText[invoice.status];
  // Storefront orders are paid online at checkout via buyer-protection escrow —
  // no due date, no payment link to share, and the buyer's contact stays with
  // the courier/chat (never surfaced to the seller here).
  const isStorefront = invoice.channel === "storefront";

  return (
    <div className="space-y-4 sm:space-y-6 rounded-lg border border-brand-border bg-white p-4 sm:p-6 shadow-card">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4 border-b border-brand-border pb-4">
        <div className="flex-1 min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-brand-text truncate">
            {invoice.invoice_type === "expense" ? "Expense" : "Invoice"}{" "}
            {invoice.display_number ?? invoice.invoice_id}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-brand-textMuted">
            Created {formatIsoDate(invoice.created_at ?? null)}
          </p>
          {invoice.paid_at && (
            <p className="mt-1 text-xs font-medium text-emerald-700">
              Paid {formatPaidAt(invoice.paid_at)}
            </p>
          )}
          {invoice.invoice_type !== "expense" && invoice.payment_reference && (
            <p className="mt-1 text-xs text-brand-textMuted">
              Transfer reference <span className="font-mono font-semibold text-brand-text">{invoice.payment_reference}</span>
              {invoice.status !== "paid" && " · look for it in your bank transfer descriptions"}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${statusToneClass(
              statusMeta.tone
            )}`}
            aria-live="polite"
            aria-label={`Invoice status: ${statusMeta.label}`}
          >
            {statusMeta.label}
          </span>
          {invoice.pdf_url && (
            <a
              href={invoice.pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-brand-jade bg-brand-jade px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-jadeHover whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              View PDF
            </a>
          )}
          {invoice.pdf_share_available && <CopyInvoicePdfLink key={invoice.invoice_id} invoiceId={invoice.invoice_id} />}
          {invoice.receipt_pdf_url && invoice.status === "paid" && (
            <a
              href={invoice.receipt_pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white whitespace-nowrap"
            >
              <Receipt className="h-3.5 w-3.5" />
              Receipt
            </a>
          )}
        </div>
      </header>
      {!isStorefront && invoice.invoice_type !== "expense" && (
        <InvoiceWhatsAppDelivery key={invoice.invoice_id} invoiceId={invoice.invoice_id} />
      )}

      {/* Body - Key Details */}
      {reviewInvoiceId && invoice.invoice_id === reviewInvoiceId && (
        <Button type="button" onClick={() => complete("review-invoice", invoice.invoice_id)}>I reviewed this invoice</Button>
      )}
      <section className="space-y-3 sm:space-y-5">
        {/* Amount Card */}
        <div className="rounded-lg border border-brand-border bg-brand-background p-3 sm:p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
            Total Amount
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-brand-primary break-words">
            {formatInvoiceAmount(Number(invoice.amount) || 0, invoiceCurrency)}
          </p>
          {invoice.discount_amount && (
            <p className="mt-1 text-sm text-brand-textMuted">
              Discount: {formatInvoiceAmount(Number(invoice.discount_amount) || 0, invoiceCurrency)}
            </p>
          )}
        </div>

        {/* Expense-specific fields */}
        {invoice.invoice_type === "expense" && (
          <>
            {invoice.vendor_name && (
              <div className="rounded-lg border border-brand-border bg-brand-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
                  Vendor
                </p>
                <p className="mt-2 text-base font-semibold text-brand-text">
                  {invoice.vendor_name}
                </p>
              </div>
            )}
            {invoice.category && (
              <div className="rounded-lg border border-brand-border bg-brand-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
                  Category
                </p>
                <p className="mt-2 text-base font-semibold text-brand-text">
                  {invoice.category}
                </p>
              </div>
            )}
            {invoice.receipt_url && (
              <div className="rounded-lg border border-brand-border bg-brand-background p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted mb-3">
                  Receipt / Proof of Purchase
                </p>
                <a
                  href={invoice.receipt_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-brand-jade bg-brand-jade px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-jadeHover"
                >
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                    />
                  </svg>
                  View Receipt
                </a>
              </div>
            )}
          </>
        )}

        {invoice.storefront_photo && <ReferencePhoto photo={invoice.storefront_photo} />}
        {invoice.storefront_delivery_address && (
          <div className="rounded-lg border border-brand-border bg-brand-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">Delivery address</p>
            <p className="mt-2 whitespace-pre-line break-words text-sm">{invoice.storefront_delivery_address}</p>
          </div>
        )}
        {/* Notes / delivery details — shown for every invoice type
            (storefront orders keep the delivery location + landmark here). */}
        {invoice.notes && (
          <div className="rounded-lg border border-brand-border bg-brand-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
              Notes
            </p>
            <p className="mt-2 whitespace-pre-line text-sm text-brand-text">{invoice.notes}</p>
          </div>
        )}

        {/* Buyer-protection panel + buyer chat — self-guards (renders nothing
            unless this invoice has a storefront escrow row). */}
        <StorefrontOrderPanel invoiceId={invoiceId} />

        {invoice.invoice_type !== "expense" && <OrderProfitCard invoiceId={invoice.invoice_id} />}

        {/* Customer Info - Only for revenue invoices */}
        {invoice.invoice_type !== "expense" && invoice.customer && (
          <div className="rounded-lg border border-brand-border bg-brand-background p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
              Customer
            </p>
            <p className="mt-2 text-base font-semibold text-brand-text">
              {invoice.customer.name}
            </p>
            {invoice.customer.phone && !isStorefront && (
              <p className="mt-1 text-sm text-brand-textMuted">
                {invoice.customer.phone}
              </p>
            )}
          </div>
        )}

        {/* Status & Due Date - Hide status selector for expenses (auto-paid) */}
        {invoice.invoice_type === "expense" ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 sm:p-4">
            <p className="text-xs sm:text-sm font-medium text-emerald-900">
              ✅ This expense was automatically marked as paid when recorded for
              tax tracking purposes.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Status Display (read-only badge) + Due Date */}
            <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
                  Status
                </p>
                <div className="mt-2">
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1.5 text-sm font-semibold ${statusToneClass(statusMeta.tone)}`}
                  >
                    {statusMeta.label}
                  </span>
                  {/* Show who updated the status */}
                  {invoice.status_updated_by_name && (invoice.status === "paid" || invoice.status === "cancelled") && (
                    <p className="mt-2 text-xs text-brand-textMuted">
                      {invoice.status === "paid" ? "Marked as paid" : "Cancelled"} by{" "}
                      <span className="font-medium text-brand-text">{invoice.status_updated_by_name}</span>
                      {invoice.status_updated_at && (
                        <> on {formatIsoDate(invoice.status_updated_at)}</>
                      )}
                    </p>
                  )}
                </div>
              </div>
              {!isStorefront && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
                    Due Date
                  </p>
                  <p className="mt-2 text-sm font-medium text-brand-text break-words">
                    {formatIsoDate(invoice.due_date ?? null)}
                  </p>
                </div>
              )}
            </div>

            {mutation.isError && (
              <div role="alert" className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                <p>{getInvoiceStatusErrorMessage(mutation.error)}</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => { void detailQuery.refetch(); }}
                    disabled={detailQuery.isFetching}
                    className="font-semibold underline disabled:opacity-50"
                  >
                    Refresh invoice
                  </button>
                  <a href="https://support.suoops.com" className="font-semibold underline">
                    Contact support
                  </a>
                  <span>Invoice ID: {invoice.invoice_id}</span>
                </div>
              </div>
            )}
            {invoice.payment_review_status && (
              <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">
                  {invoice.payment_review_status === "pending" ? "Your payment is recorded. SuoOps review is pending."
                    : invoice.payment_review_status === "approved" ? "SuoOps payment review approved."
                    : "SuoOps did not approve this payment review."}
                </p>
                <p>Your invoice stays paid in your business records. SuoOps review is separate from your confirmation of receipt.</p>
                {invoice.payment_review_note && <p className="mt-2">{invoice.payment_review_note}</p>}
                {invoice.payment_review_status === "rejected" && (
                  <a href="https://support.suoops.com" className="mt-2 inline-block font-semibold underline">Contact support about this review</a>
                )}
              </div>
            )}

            {/* Action Buttons - Only show for non-terminal states */}
            {invoice.status !== "paid" && invoice.status !== "cancelled" && (
              <div className="flex flex-wrap gap-3">
                {/* Mark as Paid - Available for pending and awaiting_confirmation */}
                {invoice.online_fee_kobo != null && (
                  <p className="w-full text-sm text-slate-600">Payment is confirmed automatically. SuoOps deducts {formatInvoiceAmount(invoice.online_fee_kobo / 100, invoiceCurrency)} only when paid. Cancellation is permanent and unavailable during an unresolved checkout.</p>
                )}
                {!fixed && invoice.online_fee_kobo == null && (invoice.status === "pending" || invoice.status === "awaiting_confirmation") && (
                  <button
                    type="button"
                    onClick={() => {
                      const partPaid = Number(invoice.amount_paid ?? 0) > 0;
                      const owed = formatInvoiceAmount(Number(partPaid ? invoice.balance_due : invoice.amount), invoiceCurrency);
                      if (confirm(`Confirm you received ${partPaid ? "the remaining" : "the full"} ${owed} for this invoice. This records payment in your business books; SuoOps may review it separately.`)) {
                        mutation.mutate("paid");
                      }
                    }}
                    disabled={mutation.isPending}
                    className="flex-1 sm:flex-none rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {mutation.isPending ? "Updating…" : "✓ Mark as Paid"}
                  </button>
                )}
                
                {/* Cancel Invoice - Always available for pending/awaiting states */}
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Cancel this invoice and close its payment page? Tell the buyer not to use any saved payment link or address. Reserved checkouts cannot be reopened. The invoice fee isn't refunded, and an online invoice is charged the wallet fee when cancelled.")) {
                      mutation.mutate("cancelled");
                    }
                  }}
                  disabled={mutation.isPending}
                  className="flex-1 sm:flex-none rounded-lg border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-600 shadow-sm transition hover:bg-rose-50 focus:outline-none focus:ring-2 focus:ring-rose-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel Invoice
                </button>
              </div>
            )}

            {invoice.invoice_type !== "expense" && !fixed && invoice.online_fee_kobo == null && <PartPayments invoice={invoice} />}

            {/* Re-open cancelled invoice */}
            {invoice.status === "cancelled" && invoice.checkout_closed && (
              <p>This checkout is closed. Create a new invoice if payment is still needed.</p>
            )}
            {invoice.status === "cancelled" && !invoice.checkout_closed && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Re-open this invoice? It will go back to Pending status.")) {
                      mutation.mutate("pending");
                    }
                  }}
                  disabled={mutation.isPending}
                  className="flex-1 sm:flex-none rounded-lg border border-brand-jade bg-white px-4 py-2.5 text-sm font-semibold text-brand-jade shadow-sm transition hover:bg-brand-jade hover:text-white focus:outline-none focus:ring-2 focus:ring-brand-jade/20 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {mutation.isPending ? "Updating…" : "↩ Re-open Invoice"}
                </button>
              </div>
            )}
          </div>
        )}

        {helpText && invoice.invoice_type !== "expense" && (
          <p className="text-xs text-brand-textMuted">{helpText}</p>
        )}

        {/* Awaiting Confirmation Alert - Only for revenue invoices */}
        {invoice.invoice_type !== "expense" &&
          !fixed && invoice.status === "awaiting_confirmation" && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-medium text-amber-900">
                ⚠️ Customer reported that they have transferred the funds.
                Please check your bank and move the status to &ldquo;Paid&rdquo;
                once cleared to automatically send their receipt.
              </p>
            </div>
          )}

        {/* Share Link - Only for revenue invoices paid off-platform. Storefront
            orders are already paid online, so there's nothing to share. */}
        {invoice.invoice_type !== "expense" && invoice.status === "pending" && shareLink && !isStorefront && (
          <div className="rounded-lg border border-brand-border bg-brand-background p-4">
            <p className="text-sm font-semibold text-brand-text">
              Customer Payment Link
            </p>
            <p className="mt-1 text-xs text-brand-textMuted">
              {fixed ? "Share this link for payment of the exact total in USDT on Ethereum."
                : "Share this link with your customer to review the invoice and choose an available payment method."}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 truncate rounded-lg border border-brand-border bg-white px-3 py-2 text-xs text-brand-text">
                {shareLink}
              </code>
              <button
                type="button"
                aria-label="Copy customer payment link to clipboard"
                onClick={handleCopyLink}
                className="w-full rounded-lg border border-brand-jade bg-brand-jade px-3 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-brand-jadeHover sm:w-auto"
              >
                {linkCopied ? "Copied!" : "Copy Link"}
              </button>
              <div aria-live="polite" className="sr-only">
                {linkCopied ? "Payment link copied to clipboard" : ""}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Line Items */}
      <section className="border-t border-brand-border pt-4 sm:pt-5">
        <h3 className="mb-3 sm:mb-4 text-sm sm:text-base font-bold text-brand-text">
          Line Items
        </h3>
        {!invoice.lines || invoice.lines.length === 0 ? (
          <p className="text-xs sm:text-sm text-brand-textMuted">
            No line items on this invoice.
          </p>
        ) : (
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <div className="inline-block min-w-full align-middle">
              <div className="overflow-hidden rounded-lg border border-brand-border">
                <table className="min-w-full divide-y divide-brand-border text-xs sm:text-sm">
                  <thead className="bg-brand-background">
                    <tr>
                      <th className="px-3 sm:px-4 py-2 sm:py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
                        Description
                      </th>
                      <th className="px-3 sm:px-4 py-2 sm:py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-textMuted">
                        Qty
                      </th>
                      <th className="px-3 sm:px-4 py-2 sm:py-3 text-left text-xs font-semibold uppercase tracking-wide text-brand-textMuted whitespace-nowrap">
                        Unit Price
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-border bg-white">
                    {invoice.lines.map((line) => (
                      <tr key={line.id}>
                        <td className="px-3 sm:px-4 py-2 sm:py-3 font-medium text-brand-text break-words max-w-[200px] sm:max-w-none">
                          {line.description}
                        </td>
                        <td className="px-3 sm:px-4 py-2 sm:py-3 text-brand-textMuted whitespace-nowrap">
                          {line.quantity}
                        </td>
                        <td className="px-3 sm:px-4 py-2 sm:py-3 text-brand-textMuted whitespace-nowrap">
                          {formatInvoiceAmount(Number(line.unit_price) || 0, invoiceCurrency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Footer Help Text */}
      <footer className="rounded-lg border border-dashed border-brand-border bg-brand-background p-4">
        <p className="text-xs text-brand-textMuted">
          {invoice.invoice_type === "expense"
            ? "💡 Expenses are automatically marked as paid for tax tracking. View the QR code verification by clicking the PDF button above."
            : invoice.status === "cancelled" ? "This payment page is closed. Do not ask your customer to pay using a saved link or address."
            : fixed ? "Payment is confirmed after conversion and verification of the naira credit. The protection fee is deducted from the proceeds."
            : "💡 Keep the status in sync as you reconcile payments. Customers can flag transfers via the shared link, and marking an invoice as paid automatically triggers the WhatsApp receipt when configured."}
        </p>
      </footer>
    </div>
  );
}
