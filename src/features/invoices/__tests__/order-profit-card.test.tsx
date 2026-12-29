import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { OrderProfitCard } from "../order-profit-card";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get, post } }));

const base = { invoice_id: "INV-1", order_id: 3, invoice_ids: ["INV-1", "INV-2"], revenue: "50000", costs_total: "4000", profit: "46000",
  costs: [{ id: 9, amount: "4000", category: "transport", description: "Fuel", merchant: null, expense_date: "2026-12-01", linked_invoice_id: "INV-1" }] };

beforeEach(() => vi.clearAllMocks());

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><OrderProfitCard invoiceId="INV-1" /></QueryClientProvider>);
}

it("shows revenue, costs and profit and adds a cost for the order", async () => {
  get.mockResolvedValue({ data: base });
  post.mockResolvedValue({ data: { ...base, costs_total: "5500", profit: "44500", costs: [...base.costs,
    { ...base.costs[0], id: 10, amount: "1500", description: "Box" }] } });
  setup();
  expect(await screen.findByText("₦46,000.00")).toBeInTheDocument();
  expect(screen.getByText(/deposit and balance/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "+ Add a cost for this order" }));
  fireEvent.change(screen.getByLabelText("Amount (₦)"), { target: { value: "1500" } });
  fireEvent.change(screen.getByLabelText("What for?"), { target: { value: "Box" } });
  fireEvent.click(screen.getByRole("button", { name: "Save cost" }));
  await waitFor(() => expect(screen.getByText("₦44,500.00")).toBeInTheDocument());
  expect(post).toHaveBeenCalledWith("/order-costs/INV-1", expect.objectContaining({ amount: 1500, description: "Box", category: "transport" }));
});

it("renders nothing when the profit summary cannot load", async () => {
  get.mockRejectedValue(new Error("nope"));
  setup();
  await waitFor(() => expect(get).toHaveBeenCalled());
  expect(screen.queryByText("Profit on this order")).toBeNull();
});
