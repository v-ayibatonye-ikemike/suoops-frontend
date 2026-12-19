import type { Invoice } from "./use-invoices";
import { InvoiceWhatsAppDelivery } from "./invoice-whatsapp-delivery";
import { CopyInvoicePdfLink } from "./copy-invoice-pdf-link";

interface InvoiceFormMessagesProps {
  invoiceType: "revenue" | "expense";
  error: string | null;
  quotaErrorMessage: string | null;
  lastPdfUrl: string | null;
  lastInvoice?: Invoice | null;
  upgradeUrl: string | null;
}

export function InvoiceFormMessages({
  invoiceType,
  error,
  quotaErrorMessage,
  lastPdfUrl,
  lastInvoice,
  upgradeUrl,
}: InvoiceFormMessagesProps) {
  const noContact = invoiceType === "revenue" && lastInvoice?.delivery_status?.whatsapp === "not_requested" &&
    lastInvoice.delivery_status.email === "not_requested";
  const sharePdf = noContact &&
    (lastInvoice.status === "pending" || lastInvoice.status === "awaiting_confirmation") && lastPdfUrl;

  return (
    <>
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
            Insufficient wallet balance
          </p>
          <p className="mt-1 text-sm text-amber-800 whitespace-pre-line">
            {quotaErrorMessage}
          </p>
          <div className="mt-3 flex flex-col sm:flex-row flex-wrap gap-3">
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
          {noContact && <p>{sharePdf
            ? "No phone or email was added. Copy the PDF link to send it yourself."
            : "No phone or email was added. Open the saved invoice to share its PDF when ready."}</p>}
          {sharePdf && <CopyInvoicePdfLink key={lastInvoice.invoice_id} invoiceId={lastInvoice.invoice_id} />}
          {!noContact && (["whatsapp", "email"] as const).map((channel) => {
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
          <a href={`/dashboard/invoices/${encodeURIComponent(lastInvoice.invoice_id)}`} className="inline-block font-semibold underline">Open saved invoice</a>
          {lastInvoice.online_fee_kobo == null && lastInvoice.currency !== "USDT" && (
            <p>Once a direct transfer clears in your bank, mark the invoice as paid to record the sale and share the receipt.</p>
          )}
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
