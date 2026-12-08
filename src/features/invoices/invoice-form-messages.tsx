import { Button } from "@/components/ui/button";
import type { Invoice } from "./use-invoices";
import { InvoiceWhatsAppDelivery } from "./invoice-whatsapp-delivery";

interface InvoiceFormMessagesProps {
  invoiceType: "revenue" | "expense";
  quota:
    | {
        invoice_balance: number;
        current_plan: string;
        can_create: boolean;
      }
    | undefined;
  error: string | null;
  quotaErrorMessage: string | null;
  lastPdfUrl: string | null;
  lastInvoice?: Invoice | null;
  upgradeUrl: string | null;
  onShowUpgradeModal: () => void;
}

export function InvoiceFormMessages({
  invoiceType,
  quota,
  error,
  quotaErrorMessage,
  lastPdfUrl,
  lastInvoice,
  upgradeUrl,
  onShowUpgradeModal,
}: InvoiceFormMessagesProps) {
  return (
    <>
      {/* Quota Display */}
      {invoiceType === "revenue" && quota && (
        <p className="text-xs text-brand-textMuted">
          {quota.invoice_balance} invoice{quota.invoice_balance === 1 ? '' : 's'} remaining
        </p>
      )}

      {invoiceType === "expense" && (
        <p className="text-xs text-brand-textMuted">
          ✅ Expenses don&apos;t count against your invoice limit
        </p>
      )}

      {/* Error Messages */}
      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-600">
          {error}
        </p>
      )}

      {/* Quota Error with Upgrade CTA */}
      {quotaErrorMessage && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">
            ⚠️ Invoice Limit Reached
          </p>
          <p className="mt-1 text-sm text-amber-800 whitespace-pre-line">
            {quotaErrorMessage}
          </p>
          <div className="mt-3 flex flex-col sm:flex-row flex-wrap gap-3">
            <Button
              type="button"
              onClick={onShowUpgradeModal}
              variant="secondary"
              className="w-full sm:w-auto"
            >
              View Plans
            </Button>
            {upgradeUrl && (
              <a
                href={upgradeUrl}
                className="inline-flex items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-amber-700 transition w-full sm:w-auto"
              >
                Top up wallet
              </a>
            )}
          </div>
        </div>
      )}

      {/* Success Message */}
      {lastInvoice?.invoice_id && (
        <div role="status" className="space-y-2 rounded-lg border border-brand-border bg-brand-background p-3 text-sm text-brand-text">
          <p className="font-semibold">Invoice saved: {lastInvoice.invoice_id}</p>
          {(["whatsapp", "email"] as const).map((channel) => {
            const delivery = lastInvoice.delivery_status?.[channel];
            const name = channel === "whatsapp" ? "WhatsApp" : "Email";
            if (channel === "whatsapp" && delivery === "queued") {
              return <InvoiceWhatsAppDelivery key={`${channel}-${lastInvoice.invoice_id}`} invoiceId={lastInvoice.invoice_id} />;
            }
            return (
              <p key={channel}>
                {delivery === "accepted" ? `${name}: accepted for sending. Delivery to the customer is not yet confirmed.`
                  : delivery === "awaiting_reply" ? `${name}: notification accepted. The customer must reply OK to receive the PDF.`
                  : delivery === "failed" ? `${name}: sending failed. Your invoice is saved; share its payment link instead of creating it again.`
                  : delivery === "not_requested" ? `${name}: not sent because no contact was provided.`
                  : `${name}: sending status is unavailable. Check with the customer before resending.`}
              </p>
            );
          })}
          <a href={`/dashboard/invoices/${encodeURIComponent(lastInvoice.invoice_id)}`} className="inline-block font-semibold underline">Open saved invoice and share payment link</a>
        </div>
      )}
      {lastPdfUrl && (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          Invoice ready.{" "}
          <a
            href={lastPdfUrl}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            View PDF
          </a>
        </p>
      )}
    </>
  );
}
