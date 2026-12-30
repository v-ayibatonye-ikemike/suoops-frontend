"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/client";
import { Button } from "@/components/ui/button";

export type WhatsAppDeliveryStatus =
  | "not_requested" | "not_confirmed" | "queued" | "sending" | "sent"
  | "delivered" | "read" | "failed" | "uncertain" | "test";

export interface InvoiceWhatsAppEvidence {
  status: WhatsAppDeliveryStatus;
  pdf_awaiting_reply: boolean;
  confirmed_at: string | null;
}

const descriptions: Record<WhatsAppDeliveryStatus, string> = {
  not_requested: "No WhatsApp number was provided. Share the saved invoice link instead.",
  not_confirmed: "Delivery is not confirmed. Check with the customer before sending another copy.",
  queued: "Queued for WhatsApp. Customer delivery is not yet confirmed.",
  sending: "Sending to WhatsApp. Customer delivery is not yet confirmed.",
  sent: "Accepted by WhatsApp. Waiting for the customer's delivery receipt.",
  delivered: "WhatsApp confirms delivery to the customer's device.",
  read: "WhatsApp confirms that the customer read the message.",
  failed: "WhatsApp sending failed. Your invoice is saved; share its payment link instead of creating it again.",
  uncertain: "WhatsApp has not confirmed the outcome. We will not automatically resend and risk duplicate messages.",
  test: "Test mode: no real WhatsApp message was sent.",
};

const awaitingReceipts = new Set<WhatsAppDeliveryStatus>(["queued", "sending", "sent", "delivered", "uncertain"]);

export function InvoiceWhatsAppDelivery({ invoiceId, embedded = false }: { invoiceId: string; embedded?: boolean }) {
  const query = useQuery({
    queryKey: ["invoice-whatsapp-delivery", invoiceId],
    queryFn: async () => {
      const { data } = await apiClient.get<InvoiceWhatsAppEvidence>(
        `/invoices/${encodeURIComponent(invoiceId)}/whatsapp-delivery`,
      );
      return data;
    },
    retry: 1,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: (current) =>
      current.state.status !== "error" &&
      current.state.dataUpdateCount < 60 &&
      current.state.data &&
      awaitingReceipts.has(current.state.data.status)
        ? 5000
        : false,
  });
  const evidence = query.data;
  const needsHelp = evidence && ["failed", "uncertain", "not_confirmed"].includes(evidence.status);

  return (
    <section
      aria-label="WhatsApp delivery"
      className={`space-y-2 text-sm text-brand-text${embedded ? "" : " rounded-lg border border-brand-border bg-brand-background p-3"}`}
    >
      {!embedded && <h3 className="font-semibold">WhatsApp delivery</h3>}
      <p role="status">
        {query.isError
          ? "Unable to check WhatsApp delivery. Your saved invoice is not affected."
          : evidence
            ? descriptions[evidence.status]
            : "Checking WhatsApp delivery..."}
      </p>
      {!query.isError && evidence?.pdf_awaiting_reply && (
        <p>The customer must reply to the WhatsApp invitation to receive the PDF. An invitation receipt does not confirm PDF delivery.</p>
      )}
      {!query.isError && evidence?.confirmed_at && (
        <p className="text-xs text-brand-textMuted">
          Receipt confirmed {new Date(evidence.confirmed_at).toLocaleString()}
        </p>
      )}
      <p className="text-xs text-brand-textMuted">Message delivery does not confirm invoice payment.</p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>
          {query.isFetching ? "Checking..." : "Refresh delivery status"}
        </Button>
        {(needsHelp || query.isError) && (
          <a href="https://support.suoops.com" className="font-semibold underline">Get delivery help</a>
        )}
      </div>
    </section>
  );
}
