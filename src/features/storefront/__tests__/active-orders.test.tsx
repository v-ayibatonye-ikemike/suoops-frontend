import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import type { ActiveOrder } from "@/api/storefront-requests";
import { ActiveOrders, OrderSchedule } from "../active-orders";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const order = {
  id: 7, customer_name: "Buyer", customer_phone: "+2348012345678", customer_email: null, delivery_address: null,
  fulfilment_method: "pickup", needed_by: "2030-06-15T13:30:00+00:00", stage: "paid", stage_label: "Payment received",
  invoice_id: "INV-7", invoice_status: "paid", amount: "18000.00", lines: [{ description: "Birthday cake", quantity: 2 }],
  tracking_url: "https://suoops.com/track/abc",
  next_statuses: [
    { status: "preparing", label: "Being prepared" }, { status: "ready", label: "Ready for pickup" },
    { status: "completed", label: "Completed" },
  ],
};

function mount(overrides: Partial<ActiveOrder> = {}) {
  vi.mocked(apiClient.get).mockImplementation(async path => path.endsWith("/measurements")
    ? { data: { entries: [{ name: "Chest", value: "40 in" }], updated_at: null } }
    : path.endsWith("/schedule")
    ? { data: { days: [
      { date: "2030-06-14", overdue: true, orders: 1, items: [{ description: "Meat pie", quantity: 40 }] },
      { date: "2030-06-15", overdue: false, orders: 1, items: [{ description: "Birthday cake", quantity: 2 }] },
    ] } }
    : { data: { total: 1, items: [{ ...order, ...overrides }] } });
  vi.mocked(apiClient.post).mockResolvedValue({ data: { ...order, stage: "ready" } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><OrderSchedule /><ActiveOrders /></QueryClientProvider>);
}

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

it("shows what to prepare per day and advances an order", async () => {
  mount();
  expect(await screen.findByText(/Overdue · .*14 Jun/)).toBeVisible();
  expect(screen.getByText("40 × Meat pie")).toBeVisible();
  expect(await screen.findByText(/Needed by .*15 Jun/)).toBeVisible();
  expect(screen.getByText("Pickup")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Mark ready for pickup" }));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/inventory/storefront/requests/7/progress", { status: "ready" }));
});

it("confirms before completing an order", async () => {
  mount();
  const complete = await screen.findByRole("button", { name: "Mark completed" });
  vi.spyOn(window, "confirm").mockReturnValueOnce(false);
  fireEvent.click(complete);
  expect(apiClient.post).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Start preparing" })).toBeEnabled();
});

it("warns, without blocking, when the rider hasn't confirmed the cash yet", async () => {
  mount({ cod_pending: true, cod_amount: "19000.00" });
  const complete = await screen.findByRole("button", { name: "Mark completed" });
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(true);
  fireEvent.click(complete);
  expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/rider hasn't confirmed collecting ₦19,000 cash.*anyway\?/));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/inventory/storefront/requests/7/progress", { status: "completed" }));
});

it("sends the server-computed balance invoice after a deposit", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  mount({ deposit_amount: "5000.00", balance_due: "13000.00", can_send_balance: true, stage: "deposit_paid" });
  expect(await screen.findByText(/Deposit ₦5,000 · balance due ₦13,000/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Send balance invoice" }));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/invoices/", expect.objectContaining({
    storefront_request_id: 7, request_balance: true, customer_phone: "+2348012345678",
  })));
});

it("edits this buyer's saved measurements", async () => {
  vi.mocked(apiClient.put).mockResolvedValue({ data: { entries: [] } });
  mount();
  fireEvent.click(await screen.findByText("Measurements & notes"));
  expect(await screen.findByDisplayValue("40 in")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Add measurement" }));
  fireEvent.change(screen.getByLabelText("Measurement 2 name"), { target: { value: " Sleeve " } });
  fireEvent.change(screen.getByLabelText("Measurement 2 value"), { target: { value: "25 in" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(apiClient.put).toHaveBeenCalledWith("/inventory/storefront/requests/7/measurements", {
    entries: [{ name: "Chest", value: "40 in" }, { name: "Sleeve", value: "25 in" }],
  }));
});

it("creates a rider link and sends it to the rider on WhatsApp", async () => {
  mount({ fulfilment_method: "delivery", delivery_address: "5 Admiralty Way", rider_name: "Musa Bello", rider_phone: "+2348051112222" });
  vi.mocked(apiClient.post).mockResolvedValue({ data: {
    rider_url: "https://suoops.com/ride/r", share_url: "https://wa.me/2348051112222?text=x", rider_name: "Musa Bello",
    rider_phone: "+2348051112222",
  } });
  expect(await screen.findByText("Rider: Musa Bello · +2348051112222")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Create rider link" }));
  fireEvent.click(await screen.findByRole("button", { name: "Create rider link" }));
  expect(await screen.findByRole("link", { name: "Send to Musa on WhatsApp" }))
    .toHaveAttribute("href", "https://wa.me/2348051112222?text=x");
  expect(apiClient.post).toHaveBeenCalledWith("/inventory/storefront/requests/7/rider-link", {
    rider_name: "Musa Bello", rider_phone: "+2348051112222", regenerate: false,
  });
});

it("marks a started booking as a no-show and shows what happens to the deposit", async () => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
  mount({
    needed_by: "2020-06-15T09:00:00+00:00", duration_minutes: 60,
    appointment: { confirmation: "no_reply", reminded_at: null, confirmed_at: null, cancelled_by_customer: false, reschedule_count: 0 },
  });
  vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 7, message: "Marked Buyer as a no-show. Your policy keeps the deposit." } });
  fireEvent.click(await screen.findByRole("button", { name: "Mark no-show" }));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/inventory/storefront/requests/7/no-show"));
  expect(await screen.findByText(/Your policy keeps the deposit/)).toBeVisible();
});

it("offers no-show only once the booking time has started", async () => {
  mount({
    duration_minutes: 60,
    appointment: { confirmation: "confirmed", reminded_at: null, confirmed_at: null, cancelled_by_customer: false, reschedule_count: 0 },
  });
  expect(await screen.findByText("Customer confirmed")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Mark no-show" })).toBeNull();
});
