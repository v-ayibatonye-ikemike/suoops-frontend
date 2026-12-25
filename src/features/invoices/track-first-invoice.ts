import { apiClient } from "@/api/client";
import { trackFirstInvoiceCreated } from "@/lib/gtag-events";

/**
 * Fire the first-invoice conversion when the invoice just created is the
 * business's first revenue invoice. Tracking must never break invoicing,
 * so failures are swallowed.
 */
export async function trackIfFirstInvoice(invoiceId: string | number | undefined) {
  if (invoiceId === undefined || invoiceId === null) return;
  try {
    const { data } = await apiClient.get<{ invoice_count: number }>(
      "/users/me/activation-state",
    );
    if (data.invoice_count === 1) trackFirstInvoiceCreated(invoiceId);
  } catch {
    // Analytics only.
  }
}
