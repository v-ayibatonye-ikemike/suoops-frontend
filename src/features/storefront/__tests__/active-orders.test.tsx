import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { ActiveOrders, OrderSchedule } from "../active-orders";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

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

function mount() {
  vi.mocked(apiClient.get).mockImplementation(async path => path.endsWith("/schedule")
    ? { data: { days: [
      { date: "2030-06-14", overdue: true, orders: 1, items: [{ description: "Meat pie", quantity: 40 }] },
      { date: "2030-06-15", overdue: false, orders: 1, items: [{ description: "Birthday cake", quantity: 2 }] },
    ] } }
    : { data: { total: 1, items: [order] } });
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
