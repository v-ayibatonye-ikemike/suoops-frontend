import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InvoiceFormMessages } from "../invoice-form-messages";
import type { Invoice } from "../use-invoices";

const invoice: Invoice = { invoice_id: "INV-DELIVERY", amount: "5000", status: "pending", pdf_url: null };

describe("Invoice delivery feedback", () => {
  it.each([
    ["accepted", /WhatsApp: accepted for sending.*not yet confirmed/],
    ["failed", /WhatsApp: sending failed.*instead of creating it again/],
    ["awaiting_reply", /WhatsApp: notification accepted.*reply OK/],
    ["not_requested", /WhatsApp: not sent because no contact was provided/],
  ] as const)("shows the %s WhatsApp outcome even without a PDF", (status, message) => {
    render(<InvoiceFormMessages invoiceType="revenue" quota={undefined} error={null}
      quotaErrorMessage={null} lastPdfUrl={null} upgradeUrl={null} onShowUpgradeModal={vi.fn()}
      lastInvoice={{ ...invoice, delivery_status: { whatsapp: status, email: "not_requested" } }} />);
    expect(screen.getByText(message)).toBeVisible();
    expect(screen.getByRole("link", { name: /Open saved invoice/ })).toHaveAttribute(
      "href", "/dashboard/invoices/INV-DELIVERY",
    );
  });

  it("does not invent a delivery success for older API responses", () => {
    render(<InvoiceFormMessages invoiceType="revenue" quota={undefined} error={null}
      quotaErrorMessage={null} lastPdfUrl={null} upgradeUrl={null} onShowUpgradeModal={vi.fn()}
      lastInvoice={invoice} />);
    expect(screen.getByText(/WhatsApp: sending status is unavailable/)).toBeVisible();
  });
});
