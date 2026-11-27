export const invoiceStatusLabels: Record<string, { label: string; tone: "neutral" | "success" | "warning" | "danger" }> = {
  pending: { label: "Awaiting bank transfer", tone: "warning" },
  awaiting_confirmation: { label: "Awaiting your confirmation", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const invoiceStatusHelpText: Record<string, string> = {
  pending: "Share the payment link below. Customer will confirm payment through the link, then you can mark as paid.",
  awaiting_confirmation: "Customer confirmed payment via the link. Check your bank, then mark as paid to send receipt and deduct inventory.",
  paid: "Payment recorded as received. Check the receipt and inventory records below.",
  cancelled: "Invoice cancelled - will not be collected.",
};

export function getInvoiceStatusMeta(invoice: { status: string; payment_review_status?: string | null }) {
  if (invoice.status === "paid" && invoice.payment_review_status === "pending") {
    return { label: "Paid - SuoOps review pending", tone: "warning" as const };
  }
  if (invoice.status === "paid" && invoice.payment_review_status === "rejected") {
    return { label: "Paid - review not approved", tone: "warning" as const };
  }
  return invoiceStatusLabels[invoice.status] ?? { label: invoice.status, tone: "neutral" as const };
}
