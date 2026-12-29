import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { LogOrder } from "../log-order";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock("@/features/dashboard/bank-details-required-gate", () => ({
  BankDetailsRequiredGate: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/features/inventory", () => ({ useProducts: () => ({ data: { products: [] } }) }));
vi.mock("@/features/invoices/use-invoice-quota", () => ({
  useInvoiceQuota: () => ({ data: { can_create: true, online_invoice_billing: true } }),
}));
vi.mock("@/lib/gtag-events", () => ({ trackInvoiceCreated: vi.fn() }));

afterEach(() => { vi.clearAllMocks(); });

function mount() {
  vi.mocked(apiClient.get).mockResolvedValue({ data: { riders: [] } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><LogOrder /></QueryClientProvider>);
  fireEvent.click(screen.getByRole("button", { name: "Log an order" }));
}

it("fills a draft from a pasted chat, saves only on confirm, then opens the invoice", async () => {
  vi.mocked(apiClient.post).mockImplementation(async (path: string) => path.endsWith("/draft-from-chat")
    ? { data: { ai_generated: false, notice: null, warnings: [], draft: {
      customer_name: "Ada Obi", customer_phone: "08031234567", customer_email: null,
      items: [{ product_id: null, description: "Jollof tray", quantity: 2, unit_price: "15000.00" }],
      needed_by_local: "2026-12-31T14:00", fulfilment_method: "delivery", delivery_address: "5 Admiralty Way, Lekki",
      pickup_address: null, notes: null,
    } } }
    : { data: {
      id: 9, source: "seller", customer_name: "Ada Obi", customer_phone: "+2348031234567", customer_email: null,
      has_phone: true, has_email: false, amount: "30000", created_at: "2026-12-29T09:00:00Z", fulfilment_method: "delivery",
      delivery_address: "5 Admiralty Way, Lekki", tracking_url: "https://suoops.com/track/abc", warnings: [],
      lines: [{ description: "Jollof tray", quantity: 2, unit_price: 15000, product_id: null }],
    } });
  mount();
  fireEvent.change(screen.getByLabelText("Paste the chat (optional)"), { target: { value: "Ada: 2 jollof trays..." } });
  fireEvent.click(screen.getByRole("button", { name: "Fill the form from this chat" }));
  expect(await screen.findByText(/Draft filled from the chat/)).toBeVisible();
  expect(screen.getByLabelText("Customer name")).toHaveValue("Ada Obi");
  expect(screen.getByLabelText("Delivery address")).toHaveValue("5 Admiralty Way, Lekki");
  expect(screen.getByLabelText("Date and time needed (optional)")).toHaveValue("2026-12-31T14:00");
  expect(apiClient.post).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole("button", { name: "Save order & create invoice" }));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/inventory/storefront/requests/log", expect.objectContaining({
    customer_name: "Ada Obi", customer_phone: "08031234567", fulfilment_method: "delivery",
    delivery_address: "5 Admiralty Way, Lekki", needed_by: "2026-12-31T14:00:00+01:00",
    items: [{ product_id: null, description: "Jollof tray", quantity: 2, unit_price: "15000" }],
  })));
  expect(await screen.findByText(/Order saved for Ada Obi/)).toBeVisible();
  expect(screen.getByText(/phone number or email you logged with the order/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Create invoice & send for payment" })).toBeVisible();
});

it("logs a delivery job with pick-up, drop-off and rider", async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 3, customer_name: "Tunde", amount: "3500", created_at: "", lines: [] } });
  mount();
  fireEvent.click(screen.getByLabelText(/Delivery job/));
  fireEvent.change(screen.getByLabelText("Customer name"), { target: { value: "Tunde" } });
  fireEvent.change(screen.getByLabelText("Customer phone (WhatsApp)"), { target: { value: "08031234567" } });
  fireEvent.click(screen.getByRole("button", { name: "Save order & create invoice" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Add the agreed price");
  fireEvent.change(screen.getByLabelText("Pick-up address"), { target: { value: "3 Allen Avenue, Ikeja" } });
  fireEvent.change(screen.getByLabelText("Drop-off address"), { target: { value: "7 Akin Adesola, VI" } });
  fireEvent.change(screen.getByLabelText("Package"), { target: { value: "documents" } });
  fireEvent.change(screen.getByLabelText("Delivery price (₦)"), { target: { value: "3500" } });
  fireEvent.change(screen.getByLabelText("Rider name"), { target: { value: "Musa" } });
  fireEvent.change(screen.getByLabelText("Rider WhatsApp number"), { target: { value: "08051112222" } });
  fireEvent.click(screen.getByRole("button", { name: "Save order & create invoice" }));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/inventory/storefront/requests/log", expect.objectContaining({
    fulfilment_method: "delivery", pickup_address: "3 Allen Avenue, Ikeja", delivery_address: "7 Akin Adesola, VI",
    items: [{ description: "Delivery: documents", quantity: 1, unit_price: "3500" }],
    rider_name: "Musa", rider_phone: "08051112222",
  })));
});
