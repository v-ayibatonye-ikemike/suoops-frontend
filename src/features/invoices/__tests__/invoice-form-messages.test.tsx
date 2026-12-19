import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InvoiceFormMessages } from "../invoice-form-messages";
import type { Invoice } from "../use-invoices";
import { apiClient } from "@/api/client";

vi.mock("@/api/client", () => ({ apiClient: { post: vi.fn() } }));
vi.mock("@/lib/share-link", () => ({ getAppOrigin: () => "https://suoops.com" }));
vi.mock("../invoice-whatsapp-delivery", () => ({
  InvoiceWhatsAppDelivery: ({ invoiceId }: { invoiceId: string }) => (
    <p>Live WhatsApp delivery for {invoiceId}</p>
  ),
}));

const invoice: Invoice = { invoice_id: "INV-DELIVERY", amount: "5000", status: "pending", pdf_url: null };

describe("Invoice delivery feedback", () => {
  it.each([
    ["accepted", /WhatsApp: accepted for sending.*not yet confirmed/],
    ["failed", /WhatsApp: sending failed.*instead of creating it again/],
    ["awaiting_reply", /WhatsApp: notification accepted.*reply OK/],
  ] as const)("shows the %s WhatsApp outcome even without a PDF", (status, message) => {
    render(<InvoiceFormMessages invoiceType="revenue" error={null}
      quotaErrorMessage={null} lastPdfUrl={null} upgradeUrl={null}
      lastInvoice={{ ...invoice, delivery_status: { whatsapp: status, email: "not_requested" } }} />);
    expect(screen.getByText(message)).toBeVisible();
    expect(screen.getByRole("link", { name: /Open saved invoice/ })).toHaveAttribute(
      "href", "/dashboard/invoices/INV-DELIVERY",
    );
  });

  it("does not invent a delivery success for older API responses", () => {
    render(<InvoiceFormMessages invoiceType="revenue" error={null}
      quotaErrorMessage={null} lastPdfUrl={null} upgradeUrl={null}
      lastInvoice={invoice} />);
    expect(screen.getByText(/WhatsApp: sending status is unavailable/)).toBeVisible();
  });

  it("checks live delivery after saving a queued invoice", () => {
    render(<InvoiceFormMessages invoiceType="revenue" error={null}
      quotaErrorMessage={null} lastPdfUrl={null} upgradeUrl={null}
      lastInvoice={{ ...invoice, delivery_status: { whatsapp: "queued" } }} />);
    expect(screen.getByText("Live WhatsApp delivery for INV-DELIVERY")).toBeVisible();
    expect(screen.queryByText(/WhatsApp: accepted for sending/)).not.toBeInTheDocument();
  });

  it("copies the short SuoOps PDF URL for an unpaid manual invoice with no contacts", async () => {
    const copy = vi.fn().mockResolvedValue(undefined);
    const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: copy } });
    const token = "abcdefghijklmnopqrstuv";
    vi.mocked(apiClient.post).mockResolvedValue({ data: { token } });
    const storedPdf = "https://storage.example/invoice.pdf?long-signed-query";
    try {
      render(<InvoiceFormMessages invoiceType="revenue" error={null}
        quotaErrorMessage={null} lastPdfUrl={storedPdf} upgradeUrl={null}
        lastInvoice={{ ...invoice, status: "awaiting_confirmation",
          delivery_status: { whatsapp: "not_requested", email: "not_requested" } }} />);
      expect(screen.getByRole("link", { name: "View PDF" })).toHaveAttribute("href", storedPdf);
      fireEvent.click(screen.getByRole("button", { name: "Copy PDF link" }));
      await waitFor(() => expect(copy).toHaveBeenCalledWith(`https://suoops.com/pdf/${token}`));
      expect(apiClient.post).toHaveBeenCalledWith("/invoices/INV-DELIVERY/pdf-share");
    } finally {
      if (clipboard) Object.defineProperty(navigator, "clipboard", clipboard);
      else Reflect.deleteProperty(navigator, "clipboard");
    }
  });

  it("points to the saved invoice if its PDF is still generating", () => {
    render(<InvoiceFormMessages invoiceType="revenue" error={null}
      quotaErrorMessage={null} lastPdfUrl={null} upgradeUrl={null}
      lastInvoice={{ ...invoice, delivery_status: { whatsapp: "not_requested", email: "not_requested" } }} />);
    expect(screen.getByText(/share its PDF when ready/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Copy PDF link" })).not.toBeInTheDocument();
  });
});
