import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InvoiceWhatsAppDelivery, type WhatsAppDeliveryStatus } from "../invoice-whatsapp-delivery";

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get } }));

function renderDelivery() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <InvoiceWhatsAppDelivery invoiceId="INV-DELIVERY" />
    </QueryClientProvider>,
  );
}

function evidence(status: WhatsAppDeliveryStatus, pdfAwaitingReply = false) {
  return { data: { status, pdf_awaiting_reply: pdfAwaitingReply, confirmed_at: null } };
}

describe("verified WhatsApp invoice delivery", () => {
  beforeEach(() => { get.mockReset(); });
  afterEach(() => vi.useRealTimers());

  it.each([
    ["queued", /Queued for WhatsApp.*not yet confirmed/],
    ["sending", /Sending to WhatsApp.*not yet confirmed/],
    ["sent", /Accepted by WhatsApp.*delivery receipt/],
    ["delivered", /confirms delivery to the customer's device/],
    ["read", /confirms that the customer read the message/],
    ["failed", /sending failed.*instead of creating it again/],
    ["uncertain", /not confirmed the outcome.*not automatically resend/],
    ["test", /no real WhatsApp message was sent/],
    ["not_requested", /No WhatsApp number was provided/],
    ["not_confirmed", /Delivery is not confirmed.*Check with the customer/],
  ] satisfies [WhatsAppDeliveryStatus, RegExp][])("shows %s without claiming payment", async (status, text) => {
    get.mockResolvedValue(evidence(status));
    renderDelivery();
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getByText("Message delivery does not confirm invoice payment.")).toBeVisible();
    expect(get).toHaveBeenCalledWith("/invoices/INV-DELIVERY/whatsapp-delivery");
  });

  it("distinguishes a read invitation from receipt of the actual PDF", async () => {
    get.mockResolvedValue(evidence("read", true));
    renderDelivery();
    expect(await screen.findByText(/invitation receipt does not confirm PDF delivery/)).toBeVisible();
  });

  it("shows loading instead of inventing confirmation", () => {
    get.mockReturnValue(new Promise(() => {}));
    renderDelivery();
    expect(screen.getByRole("status")).toHaveTextContent("Checking WhatsApp delivery");
    expect(screen.queryByText(/confirms delivery/)).not.toBeInTheDocument();
  });

  it("refreshes the saved invoice status without creating or resending an invoice", async () => {
    get.mockResolvedValueOnce(evidence("sent")).mockResolvedValue(evidence("read"));
    renderDelivery();
    expect(await screen.findByText(/Accepted by WhatsApp/)).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Refresh delivery status" }));
    expect(await screen.findByText(/confirms that the customer read/)).toBeVisible();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("surfaces lookup failure and allows a safe status-only retry", async () => {
    vi.useFakeTimers();
    get.mockRejectedValue(new Error("Connection unavailable"));
    renderDelivery();
    await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
    expect(screen.getByRole("status")).toHaveTextContent("Unable to check WhatsApp delivery");
    expect(screen.getByRole("link", { name: "Get delivery help" })).toHaveAttribute("href", "https://support.suoops.com");
    const calls = get.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(get).toHaveBeenCalledTimes(calls);
  });

  it("bounds automatic polling instead of polling forever", async () => {
    vi.useFakeTimers();
    get.mockResolvedValue(evidence("sent"));
    renderDelivery();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    for (let count = 0; count < 65; count += 1) {
      await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    }
    expect(get).toHaveBeenCalledTimes(60);
  });
});
