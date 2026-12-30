"use client";

import type { ReactNode } from "react";
import { Copy, FileText, MessageCircle, Receipt } from "lucide-react";

import { CopyInvoicePdfLink } from "./copy-invoice-pdf-link";
import { formatInvoiceAmount, SUPPORT_URL, whatsappLink } from "./invoice-detail-parts";
import type { InvoicePaymentMode } from "./status-map";
import type { InvoiceDetail } from "./use-invoice-detail";
import { getInvoiceStatusErrorMessage, type useUpdateInvoiceStatus } from "./use-update-invoice-status";

type StatusMutation = ReturnType<typeof useUpdateInvoiceStatus>;

const primaryBtn =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-jade px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-jadeHover focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-jade focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryBtn =
  "inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-brand-teal/30 bg-white px-3 text-sm font-semibold text-brand-evergreen transition hover:bg-brand-background focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-jade disabled:cursor-not-allowed disabled:opacity-50";

/** One short inline error with recovery links; the hook's toast is off so it shows once. */
function ActionError({ mutation, invoice, onRefresh, refreshing }: {
  mutation: StatusMutation;
  invoice: InvoiceDetail;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  return (
    <div role="alert" className="space-y-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
      <p>{getInvoiceStatusErrorMessage(mutation.error)}</p>
      <p className="flex flex-wrap items-center gap-x-3 text-xs">
        <button type="button" onClick={onRefresh} disabled={refreshing} className="min-h-11 font-semibold underline disabled:opacity-50">
          Refresh invoice
        </button>
        <a href={SUPPORT_URL} className="inline-flex min-h-11 items-center font-semibold underline">Contact support</a>
        <span>Invoice ID: {invoice.invoice_id}</span>
      </p>
    </div>
  );
}

function PdfLinks({ invoice, includeReceipt }: { invoice: InvoiceDetail; includeReceipt: boolean }) {
  const receipt = includeReceipt && invoice.status === "paid" ? invoice.receipt_pdf_url : null;
  if (!receipt && !invoice.pdf_url) return null;
  return (
    <div className="flex gap-2">
      {receipt && (
        <a href={receipt} target="_blank" rel="noopener noreferrer" className={secondaryBtn}>
          <Receipt aria-hidden className="h-4 w-4" /> Receipt
        </a>
      )}
      {invoice.pdf_url && (
        <a href={invoice.pdf_url} target="_blank" rel="noopener noreferrer" className={secondaryBtn}>
          <FileText aria-hidden className="h-4 w-4" /> View PDF
        </a>
      )}
    </div>
  );
}

export interface ActionContext {
  invoice: InvoiceDetail;
  mode: InvoicePaymentMode;
  isStorefront: boolean;
  feeNaira: number | null;
  shareLink: string;
  linkCopied: boolean;
  onCopyLink: () => void;
  mutation: StatusMutation;
  onRefresh: () => void;
  refreshing: boolean;
}

/** The single action area, driven by payment mode + status. */
export function PrimaryActions(ctx: ActionContext) {
  const { invoice, mode, isStorefront, feeNaira, shareLink, linkCopied, onCopyLink, mutation } = ctx;
  const currency = invoice.currency ?? "NGN";
  const money = (value: number) => formatInvoiceAmount(value, currency);
  const amount = Number(invoice.amount) || 0;
  const isOpen = invoice.status === "pending" || invoice.status === "awaiting_confirmation";
  const canShare = invoice.status === "pending" && Boolean(shareLink) && !isStorefront;
  const showError = mutation.isError && mutation.variables !== "cancelled";
  const firstName = invoice.customer?.name?.trim().split(/\s+/)[0];
  const invoiceNo = invoice.display_number ?? invoice.invoice_id;

  const shareText =
    mode === "manual"
      ? `Hello${firstName ? ` ${firstName}` : ""}, a reminder about invoice ${invoiceNo} for ${money(amount)}. See the bank details and pay here: ${shareLink}`
      : `Hello${firstName ? ` ${firstName}` : ""}, here is invoice ${invoiceNo} for ${money(amount)}. Pay securely online here: ${shareLink}`;
  const shareRow = canShare && (
    <div className="flex gap-2">
      <a
        href={whatsappLink(shareText, isStorefront ? null : invoice.customer?.phone)}
        target="_blank"
        rel="noopener noreferrer"
        className={mode === "manual" ? secondaryBtn : `${primaryBtn} flex-1`}
      >
        <MessageCircle aria-hidden className="h-4 w-4" />
        {mode === "manual" ? "Send reminder" : "Share payment link"}
      </a>
      <button type="button" onClick={onCopyLink} aria-label="Copy customer payment link" className={`${secondaryBtn} ${mode === "manual" ? "" : "flex-none"}`}>
        <Copy aria-hidden className="h-4 w-4" />
        {linkCopied ? "Copied!" : "Copy link"}
      </button>
      <span aria-live="polite" className="sr-only">{linkCopied ? "Payment link copied to clipboard" : ""}</span>
    </div>
  );

  let body: ReactNode = null;
  if (invoice.status === "paid") {
    body = (
      <>
        {mode !== "manual" && (
          <p className="text-sm text-brand-text">Paid online and confirmed automatically.</p>
        )}
        <PdfLinks invoice={invoice} includeReceipt />
      </>
    );
  } else if (invoice.status === "cancelled") {
    body = (
      <>
        <p className="text-sm text-brand-textMuted">
          {invoice.checkout_closed
            ? "This checkout is closed. Create a new invoice if payment is still needed."
            : "This payment page is closed. Don't ask your customer to pay with a saved link."}
        </p>
        {!invoice.checkout_closed && (
          <button
            type="button"
            className={`${secondaryBtn} w-full`}
            disabled={mutation.isPending}
            onClick={() => {
              if (confirm("Re-open this invoice? It will go back to Pending status.")) mutation.mutate("pending");
            }}
          >
            {mutation.isPending ? "Updating…" : "↩ Re-open invoice"}
          </button>
        )}
      </>
    );
  } else if (isOpen && mode === "manual") {
    const partPaid = Number(invoice.amount_paid ?? 0) > 0;
    const owed = money(Number(partPaid ? invoice.balance_due : invoice.amount) || 0);
    const awaiting = invoice.status === "awaiting_confirmation";
    body = (
      <>
        <p className={awaiting ? "rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" : "text-sm text-brand-textMuted"}>
          {awaiting
            ? `Customer says they sent ${owed}. Check your bank before confirming.`
            : "Customer pays by bank transfer to your account. Mark it paid once the money lands."}
        </p>
        <button
          type="button"
          className={primaryBtn}
          disabled={mutation.isPending}
          onClick={() => {
            if (confirm(`Confirm you received ${partPaid ? "the remaining" : "the full"} ${owed} for this invoice. This records payment in your business books; SuoOps may review it separately.`)) {
              mutation.mutate("paid");
            }
          }}
        >
          {mutation.isPending ? "Updating…" : awaiting ? "✓ Confirm payment" : "✓ Mark as paid"}
        </button>
        {shareRow}
      </>
    );
  } else if (isOpen && mode === "online") {
    body = (
      <>
        <p className="text-sm text-brand-text">
          {isStorefront ? "Customer pays at checkout on your store." : "Customer pays online."} We confirm automatically.
        </p>
        {feeNaira != null && (
          <p className="text-xs text-brand-textMuted">SuoOps fee {money(feeNaira)} is deducted only when paid.</p>
        )}
        {shareRow}
      </>
    );
  } else if (isOpen && mode === "usdt") {
    body = (
      <>
        <p className="text-sm text-brand-text">Customer pays the exact total in USDT on Ethereum.</p>
        <p className="text-xs text-brand-textMuted">
          Payment is confirmed after conversion and verification of the naira credit. The protection fee is deducted from the proceeds.
        </p>
        {shareRow}
      </>
    );
  }

  if (!body && !showError) return null;
  return (
    <section aria-label="Invoice actions" className="space-y-3 sm:max-w-lg">
      {body}
      {showError && <ActionError mutation={mutation} invoice={invoice} onRefresh={ctx.onRefresh} refreshing={ctx.refreshing} />}
    </section>
  );
}

/** Low-emphasis actions: PDF tools, cancel (with fee copy) and support. */
export function MoreActions(ctx: ActionContext) {
  const { invoice, mode, feeNaira, mutation } = ctx;
  const isOpen = invoice.status === "pending" || invoice.status === "awaiting_confirmation";
  const blockReason = invoice.cancel_block_reason?.trim() || null;
  const showError = mutation.isError && mutation.variables === "cancelled";
  const fee = feeNaira != null ? formatInvoiceAmount(feeNaira, invoice.currency ?? "NGN") : null;
  const feeCopy =
    mode === "online"
      ? `Cancelling closes the checkout for good. The SuoOps fee${fee ? ` of ${fee}` : ""} is charged when you cancel.`
      : mode === "usdt"
        ? "Cancelling closes the payment page for good. The invoice fee isn't refunded."
        : "Cancelling closes the payment link. The SuoOps invoice fee was charged when you issued it and isn't refunded.";

  return (
    <details className="group border-t border-brand-border" open={showError || undefined}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center text-sm font-medium text-brand-textMuted [&::-webkit-details-marker]:hidden">
        More actions
      </summary>
      <div className="space-y-4 pb-2 text-sm">
        {invoice.status !== "paid" && <PdfLinks invoice={invoice} includeReceipt={false} />}
        {invoice.pdf_share_available && <CopyInvoicePdfLink key={invoice.invoice_id} invoiceId={invoice.invoice_id} variant="outline" />}

        {isOpen && (
          <div className="space-y-2">
            <p id={`cancel-note-${invoice.invoice_id}`} className="text-xs text-brand-textMuted">
              {blockReason ? (
                <><span className="font-semibold text-brand-text">Can&apos;t cancel right now.</span> {blockReason}</>
              ) : feeCopy}
            </p>
            <div className="flex flex-wrap items-center gap-x-4">
              <button
                type="button"
                disabled={Boolean(blockReason) || mutation.isPending}
                aria-describedby={`cancel-note-${invoice.invoice_id}`}
                onClick={() => {
                  if (confirm(`Cancel this invoice and close its payment page? Tell the buyer not to use any saved payment link or address. ${feeCopy}`)) {
                    mutation.mutate("cancelled");
                  }
                }}
                className="inline-flex min-h-11 items-center rounded-lg border border-rose-200 bg-white px-4 font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-brand-border disabled:text-brand-textMuted disabled:hover:bg-white"
              >
                Cancel invoice
              </button>
              {blockReason && (
                <a href={SUPPORT_URL} className="inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline">Contact support</a>
              )}
            </div>
            {showError && <ActionError mutation={mutation} invoice={invoice} onRefresh={ctx.onRefresh} refreshing={ctx.refreshing} />}
          </div>
        )}

        {mode === "manual" && isOpen && (
          <p className="text-xs text-brand-textMuted">
            Customers can tell you they&apos;ve paid through the shared link. Marking an invoice as paid sends the WhatsApp receipt when configured.
          </p>
        )}
        <p className="flex flex-wrap items-center gap-x-3 text-xs text-brand-textMuted">
          <span>Invoice ID {invoice.invoice_id}</span>
          <a href={SUPPORT_URL} className="inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline">Get help</a>
        </p>
      </div>
    </details>
  );
}
