"use client";

import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { FileText, MessageCircle, Phone } from "lucide-react";

import { getOnlinePaymentsStatus } from "@/api/payments-storefront";
import { Button } from "@/components/ui/button";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import { ReferencePhoto } from "@/features/storefront/reference-photo";
import { buildInvoiceShareLink } from "@/lib/share-link";

import { MoreActions, PrimaryActions, type ActionContext } from "./invoice-detail-actions";
import {
  Disclosure,
  ExpenseDetails,
  formatInvoiceAmount,
  formatShortDate,
  LineItems,
  PaymentModeChip,
  StatusPill,
  whatsappLink,
} from "./invoice-detail-parts";
import { CopyInvoicePdfLink } from "./copy-invoice-pdf-link";
import { InvoiceWhatsAppDelivery } from "./invoice-whatsapp-delivery";
import { OrderProfitCard, useOrderProfit } from "./order-profit-card";
import { PartPayments } from "./part-payments";
import { getInvoicePaymentMode, getInvoiceStatusMeta } from "./status-map";
import { StorefrontOrderPanel, useOrderEscrow, type OrderEscrow } from "./storefront-order-panel";
import { useInvoiceDetail, type InvoiceDetail } from "./use-invoice-detail";
import { useUpdateInvoiceStatus } from "./use-update-invoice-status";

const naira = (value: number) => `₦${value.toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

/** Online-only: buyer protection, fee and payout in one place. */
function CheckoutPayout({ invoice, escrow, feeNaira, payoutNaira, onlineOff }: {
  invoice: InvoiceDetail;
  escrow: OrderEscrow | null | undefined;
  feeNaira: number | null;
  payoutNaira: number | null;
  onlineOff: boolean;
}) {
  const showBreakdown = !escrow && feeNaira != null && invoice.status !== "cancelled";
  return (
    <section aria-labelledby={`checkout-${invoice.invoice_id}`} className="space-y-3 rounded-lg border border-brand-jade/30 bg-brand-jade/5 p-4">
      <h3 id={`checkout-${invoice.invoice_id}`} className="text-sm font-semibold text-brand-evergreen">Checkout &amp; payout</h3>
      {onlineOff && (
        <p className="text-xs text-brand-textMuted">Created with online checkout on. Customers pay through the link.</p>
      )}
      {showBreakdown && (
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-brand-textMuted">Customer pays</dt>
            <dd>{naira(Number(invoice.amount) || 0)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-brand-textMuted">SuoOps fee</dt>
            <dd>−{naira(feeNaira)}</dd>
          </div>
          {payoutNaira != null && (
            <div className="flex justify-between gap-3 border-t border-brand-jade/20 pt-1 font-semibold">
              <dt>You get</dt>
              <dd>{naira(payoutNaira)}</dd>
            </div>
          )}
        </dl>
      )}
      {showBreakdown && invoice.status === "pending" && (
        <p className="text-xs text-brand-textMuted">
          <span className="font-semibold text-brand-text">Next step:</span> share the link. We mark it paid when the payment lands.
        </p>
      )}
      <StorefrontOrderPanel invoiceId={invoice.invoice_id} embedded />
    </section>
  );
}

export function InvoiceDetailPanel({ invoiceId }: { invoiceId: string | null }) {
  const { reviewInvoiceId, complete } = useBusinessWorkflow();
  const detailQuery = useInvoiceDetail(invoiceId);
  const mutation = useUpdateInvoiceStatus(invoiceId, { toastErrors: false });
  const [linkCopied, setLinkCopied] = useState(false);
  const invoice = detailQuery.data as InvoiceDetail | undefined;
  const isRevenue = Boolean(invoice) && invoice?.invoice_type !== "expense";
  const mode = invoice ? getInvoicePaymentMode(invoice) : "manual";
  const escrowQuery = useOrderEscrow(invoiceId, isRevenue);
  const escrow = escrowQuery.data;
  const isOnline = isRevenue && (mode === "online" || Boolean(escrow));
  const onlinePayments = useQuery({
    queryKey: ["onlinePaymentsStatus"],
    queryFn: getOnlinePaymentsStatus,
    enabled: isOnline,
    staleTime: 60_000,
    retry: false,
  });
  const profit = useOrderProfit(invoice?.invoice_id ?? "", isRevenue);

  const statusMeta = useMemo(
    () => (invoice ? getInvoiceStatusMeta(invoice) : { label: "Unknown", tone: "neutral" as const }),
    [invoice],
  );
  const shareLink = invoice?.invoice_id ? buildInvoiceShareLink(invoice.invoice_id) : "";

  const handleCopyLink = useCallback(async () => {
    if (!shareLink || typeof navigator === "undefined" || !navigator.clipboard) {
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

  if (!invoiceId) return null;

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
        <p className="text-sm text-rose-800">Failed to load invoice details. Please refresh.</p>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="rounded-lg border border-brand-border bg-white p-6 shadow-card">
        <p className="text-sm text-brand-textMuted">No invoice data available.</p>
      </div>
    );
  }

  const currency = invoice.currency ?? "NGN";
  const isExpense = invoice.invoice_type === "expense";
  // Storefront orders are paid at checkout under buyer protection: no due date,
  // no link to share, and the buyer's contact stays with the courier/chat.
  const isStorefront = invoice.channel === "storefront";
  const amount = Number(invoice.amount) || 0;
  const feeNaira = isOnline && invoice.online_fee_kobo != null ? invoice.online_fee_kobo / 100 : null;
  const payoutNaira = escrow
    ? (escrow.international_fees ? null : escrow.payout_naira)
    : feeNaira != null ? Math.max(amount - feeNaira, 0) : null;
  const created = formatShortDate(invoice.created_at);
  const due = isStorefront ? null : formatShortDate(invoice.due_date);
  const paid = formatShortDate(invoice.paid_at);
  const phone = !isStorefront ? invoice.customer?.phone : null;
  const firstName = invoice.customer?.name?.trim().split(/\s+/)[0];
  const lines = invoice.lines ?? [];
  const profitData = profit.data;
  const hasProfit = Boolean(
    isRevenue && !profit.isError && profitData && Array.isArray(profitData.costs) && Array.isArray(profitData.invoice_ids),
  );
  const partPaid = Number(invoice.amount_paid ?? 0);
  const isOpen = invoice.status === "pending" || invoice.status === "awaiting_confirmation";

  const actionContext: ActionContext = {
    invoice,
    mode: escrow ? "online" : mode,
    isStorefront,
    feeNaira,
    shareLink,
    linkCopied,
    onCopyLink: () => void handleCopyLink(),
    mutation,
    onRefresh: () => void detailQuery.refetch(),
    refreshing: detailQuery.isFetching,
  };

  return (
    <article className="space-y-4 rounded-lg border border-brand-border bg-white p-4 shadow-card sm:p-6">
      <header className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-brand-textMuted">
              {isExpense ? "Expense" : "Invoice"} {invoice.display_number ?? invoice.invoice_id}
            </h2>
            {isRevenue && invoice.customer?.name && (
              <p className="truncate text-base font-semibold text-brand-text">{invoice.customer.name}</p>
            )}
            {isExpense && invoice.vendor_name && (
              <p className="truncate text-base font-semibold text-brand-text">{invoice.vendor_name}</p>
            )}
          </div>
          <StatusPill label={statusMeta.label} tone={statusMeta.tone} />
        </div>

        <p className="break-words text-3xl font-bold text-brand-evergreen">{formatInvoiceAmount(amount, currency)}</p>
        {invoice.discount_amount && Number(invoice.discount_amount) > 0 && (
          <p className="text-xs text-brand-textMuted">
            Includes {formatInvoiceAmount(Number(invoice.discount_amount) || 0, currency)} discount
          </p>
        )}
        {partPaid > 0 && isOpen && (
          <p className="text-xs text-brand-textMuted">
            {formatInvoiceAmount(partPaid, currency)} received · {formatInvoiceAmount(Number(invoice.balance_due ?? 0), currency)} left
          </p>
        )}

        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-brand-textMuted">
          {isRevenue && <PaymentModeChip mode={actionContext.mode} />}
          {created && <span>Created {created}</span>}
          {due && <span>Due {due}</span>}
          {paid && <span className="font-medium text-emerald-700">Paid {paid}</span>}
        </p>
        {invoice.status_updated_by_name && (invoice.status === "paid" || invoice.status === "cancelled") && (
          <p className="text-xs text-brand-textMuted">
            {invoice.status === "paid" ? "Marked as paid" : "Cancelled"} by{" "}
            <span className="font-medium text-brand-text">{invoice.status_updated_by_name}</span>
            {invoice.status_updated_at && <> on {formatShortDate(invoice.status_updated_at)}</>}
          </p>
        )}
        {isRevenue && mode === "manual" && !escrow && invoice.payment_reference && (
          <p className="text-xs text-brand-textMuted">
            Transfer reference <span className="font-mono font-semibold text-brand-text">{invoice.payment_reference}</span>
            {invoice.status !== "paid" && " · look for it in your bank transfer descriptions"}
          </p>
        )}
        {phone && (
          <div className="flex gap-2">
            <a href={`tel:${phone}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-brand-border px-3 text-sm font-medium text-brand-evergreen hover:bg-brand-background">
              <Phone aria-hidden className="h-4 w-4" />
              <span className="sr-only">Call </span>{phone}
            </a>
            <a
              href={whatsappLink(`Hello${firstName ? ` ${firstName}` : ""}`, phone)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp ${invoice.customer?.name ?? "customer"}`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border border-brand-border px-3 text-sm font-medium text-brand-evergreen hover:bg-brand-background"
            >
              <MessageCircle aria-hidden className="h-4 w-4" />
              <span aria-hidden>WhatsApp</span>
            </a>
          </div>
        )}
      </header>

      {reviewInvoiceId && invoice.invoice_id === reviewInvoiceId && (
        <Button type="button" onClick={() => complete("review-invoice", invoice.invoice_id)}>I reviewed this invoice</Button>
      )}

      {isExpense ? (
        <>
          <ExpenseDetails invoice={invoice} />
          {invoice.pdf_url && (
            <a href={invoice.pdf_url} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-brand-teal/30 px-4 text-sm font-semibold text-brand-evergreen hover:bg-brand-background">
              <FileText aria-hidden className="h-4 w-4" /> View PDF &amp; QR verification
            </a>
          )}
          {invoice.pdf_share_available && <CopyInvoicePdfLink key={invoice.invoice_id} invoiceId={invoice.invoice_id} />}
        </>
      ) : (
        <>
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
                <a href="https://support.suoops.com" className="mt-2 inline-flex min-h-11 items-center font-semibold underline">Contact support about this review</a>
              )}
            </div>
          )}

          <PrimaryActions {...actionContext} />

          {isOnline && (
            <CheckoutPayout
              invoice={invoice}
              escrow={escrow}
              feeNaira={feeNaira}
              payoutNaira={payoutNaira}
              onlineOff={onlinePayments.data?.enabled === false}
            />
          )}

          <div>
            {mode === "manual" && !escrow && (isOpen || partPaid > 0) && (
              <Disclosure
                title="Part payments"
                hint={partPaid > 0 ? `${formatInvoiceAmount(partPaid, currency)} received` : undefined}
                defaultOpen={partPaid > 0}
              >
                <PartPayments invoice={invoice} />
              </Disclosure>
            )}
            {(lines.length > 0 || invoice.storefront_photo) && (
              <Disclosure title="Items" hint={lines.length > 0 ? `${lines.length} item${lines.length === 1 ? "" : "s"}` : undefined}>
                {lines.length > 0 && <LineItems invoice={invoice} />}
                {invoice.storefront_photo && <div className="mt-3"><ReferencePhoto photo={invoice.storefront_photo} /></div>}
              </Disclosure>
            )}
            {invoice.storefront_delivery_address && (
              <Disclosure title="Delivery address">
                <p className="whitespace-pre-line break-words text-sm">{invoice.storefront_delivery_address}</p>
              </Disclosure>
            )}
            {hasProfit && profitData && (
              <Disclosure title="Profit & costs" hint={`Profit ${naira(Number(profitData.profit))}`}>
                <OrderProfitCard invoiceId={invoice.invoice_id} embedded />
              </Disclosure>
            )}
            {!isStorefront && (
              <Disclosure title="WhatsApp delivery">
                <InvoiceWhatsAppDelivery key={invoice.invoice_id} invoiceId={invoice.invoice_id} embedded />
              </Disclosure>
            )}
            {invoice.notes && (
              <Disclosure title="Notes">
                <p className="whitespace-pre-line break-words text-sm text-brand-text">{invoice.notes}</p>
              </Disclosure>
            )}
            <MoreActions {...actionContext} />
          </div>
        </>
      )}
    </article>
  );
}
