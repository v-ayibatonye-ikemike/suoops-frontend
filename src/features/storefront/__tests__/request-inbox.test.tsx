import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { RequestInbox, RequestNotification } from "../request-inbox";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), delete: vi.fn(), post: vi.fn() } }));
vi.mock("@/features/dashboard/bank-details-required-gate", () => ({
  BankDetailsRequiredGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/features/inventory", () => ({ useProducts: () => ({ data: { products: [] } }) }));
vi.mock("@/features/invoices/use-invoice-quota", () => ({
  useInvoiceQuota: () => ({ data: { can_create: true, online_invoice_billing: false } }),
}));
vi.mock("@/lib/gtag-events", () => ({ trackInvoiceCreated: vi.fn() }));

const request = {
  id: 32, customer_name: "Buyer", customer_email: null, customer_phone: null, has_email: true, has_phone: false,
  delivery_address: null, delivery_area: "Ikeja", fulfilment_method: "delivery" as const,
  has_photo: true,
  amount: "2050.00", created_at: "2026-08-25T12:00:00Z",
  lines: [
    { description: "Soap", quantity: 2, unit_price: 1000, product_id: 1 },
    { description: "Packaging", quantity: 1, unit_price: 50, product_id: null },
  ],
};

function setup(enabled: boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(apiClient.get).mockImplementation(async path => {
    if (path === "/inventory/storefront/requests") {
      const items = vi.mocked(apiClient.post).mock.calls.length || vi.mocked(apiClient.delete).mock.calls.length ? [] : [request];
      return { data: { items, total: items.length } };
    }
    if (path === "/invoices/online-payments-status") return { data: { enabled } };
    if (path === "/inventory/storefront/requests/32/photo") return { data: { reference_photo: "YWJj" } };
    return { data: {} };
  });
  render(<QueryClientProvider client={client}><RequestNotification /><RequestInbox /></QueryClientProvider>);
}

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

it("reviews, edits and sends a linked manual invoice, retaining delivery status after refresh", async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { invoice_id: "INV-123", delivery_status: { email: "accepted" } } });
  setup(false);
  expect(await screen.findByText("Delivery area: Ikeja")).toBeVisible();
  expect(screen.getByText(/email provided. Contact details appear after you send the invoice/)).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: /Review & create/ }));
  expect(screen.getByText(/SuoOps sends this invoice to the buyer's email/)).toBeVisible();
  expect(screen.queryByLabelText("Customer email")).toBeNull();
  expect(await screen.findByAltText("Buyer reference photo")).toHaveAttribute("src", "data:image/webp;base64,YWJj");
  expect(apiClient.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Add line" }));
  fireEvent.change(screen.getAllByPlaceholderText("What are you charging for?")[2], { target: { value: "Delivery" } });
  fireEvent.change(screen.getAllByPlaceholderText("0.00")[2], { target: { value: "500" } });
  fireEvent.click(screen.getByRole("button", { name: "Create invoice & send for payment" }));
  expect(await screen.findByText(/Invoice saved: INV-123/)).toBeVisible();
  expect(apiClient.post).toHaveBeenCalledWith("/invoices/", expect.objectContaining({
    storefront_request_id: 32, amount: 2550,
    lines: [...request.lines, { description: "Delivery", quantity: 1, unit_price: 500, product_id: null }],
  }), undefined);
  await screen.findByText("0 pending invoice requests");
  expect(screen.getByText(/Email: accepted for sending/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /Create invoice/ })).toBeNull();
});

it("blocks conversion when payments are enabled but permits dismissal", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  setup(true);
  await screen.findByText(/Ask buyers to check out online/);
  expect(screen.queryByRole("button", { name: /Review & create/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  await waitFor(() => expect(apiClient.delete).toHaveBeenCalledWith("/inventory/storefront/requests/32"));
  expect(await screen.findByText("0 pending invoice requests")).toBeVisible();
});

it("asks for a valid deposit before sending the first invoice", async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { invoice_id: "INV-9", delivery_status: { email: "accepted" } } });
  setup(false);
  fireEvent.click(await screen.findByRole("button", { name: /Review & create/ }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Ask for a deposit first" }));
  const deposit = screen.getByLabelText("Deposit amount (₦)");
  const send = screen.getByRole("button", { name: "Create invoice & send for payment" });
  fireEvent.change(deposit, { target: { value: "2000" } });
  fireEvent.click(send);
  expect(await screen.findByText(/deposit and the balance must each be at least/)).toBeVisible();
  expect(apiClient.post).not.toHaveBeenCalled();
  fireEvent.change(deposit, { target: { value: "500" } });
  fireEvent.click(send);
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/invoices/", expect.objectContaining({
    storefront_request_id: 32, deposit_amount: 500, amount: 2050,
  }), undefined));
});

it("never sends client-side contact details for a storefront request", async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { invoice_id: "INV-5", delivery_status: { email: "accepted" } } });
  setup(false);
  fireEvent.click(await screen.findByRole("button", { name: /Review & create/ }));
  fireEvent.click(screen.getByRole("button", { name: "Create invoice & send for payment" }));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalled());
  const body = vi.mocked(apiClient.post).mock.calls[0][1] as Record<string, unknown>;
  expect(body).not.toHaveProperty("customer_email");
  expect(body).not.toHaveProperty("customer_phone");
});

it("lets the seller invoice an order they logged even when online payments are on", async () => {
  const logged = {
    ...request, id: 40, source: "seller" as const, customer_name: "Ada", customer_phone: "+2348031234567",
    has_phone: true, has_email: false, has_photo: false, delivery_address: "5 Admiralty Way, Lekki", notes: "Wants it boxed",
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(apiClient.get).mockImplementation(async path => path === "/invoices/online-payments-status"
    ? { data: { enabled: true } } : { data: { items: [logged], total: 1 } });
  render(<QueryClientProvider client={client}><RequestInbox /></QueryClientProvider>);
  expect(await screen.findByText("Logged by you")).toBeVisible();
  expect(screen.getByText("+2348031234567")).toBeVisible();
  expect(screen.getByText("Delivery to 5 Admiralty Way, Lekki")).toBeVisible();
  expect(screen.getByText("Note: Wants it boxed")).toBeVisible();
  fireEvent.click(await screen.findByRole("button", { name: /Review & create/ }));
  expect(await screen.findByText(/phone number or email you logged with the order/)).toBeVisible();
  expect(screen.queryByText(/Ask the buyer to check out online/)).toBeNull();
});

it("sends the draft invoice in one tap after showing the fee, or opens it for editing", async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { invoice_id: "INV-77" } });
  const withDraft = { ...request, expires_at: "2026-08-28T12:00:00Z", draft_invoice: { amount: "2050.00", lines: request.lines, fee_kobo: 5000 } };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.mocked(apiClient.get).mockImplementation(async path => {
    if (path === "/inventory/storefront/requests") {
      const items = vi.mocked(apiClient.post).mock.calls.length ? [] : [withDraft];
      return { data: { items, total: items.length } };
    }
    if (path === "/invoices/online-payments-status") return { data: { enabled: false } };
    return { data: {} };
  });
  render(<QueryClientProvider client={client}><RequestInbox /></QueryClientProvider>);
  expect(await screen.findByText(/Expires .* unless you send the invoice/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /Review & create/ })).toBeNull();
  fireEvent.click(await screen.findByRole("button", { name: "Draft invoice ready — review & send" }));
  expect(screen.getByText(/charged ₦50.00 when you create this invoice; cancelling later doesn.t refund it/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Edit draft" }));
  expect(await screen.findByRole("button", { name: "Create invoice & send for payment" })).toBeVisible();
  expect(apiClient.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  fireEvent.click(await screen.findByRole("button", { name: "Draft invoice ready — review & send" }));
  fireEvent.click(screen.getByRole("button", { name: /Send invoice/ }));
  expect(await screen.findByText("Invoice INV-77 sent to Buyer.")).toBeVisible();
  expect(apiClient.post).toHaveBeenCalledWith("/inventory/storefront/requests/32/issue", { expected_fee_kobo: 5000 });
});
