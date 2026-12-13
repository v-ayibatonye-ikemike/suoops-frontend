import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import AnalyticsPage from "../../../../app/(dashboard)/dashboard/analytics/page";
import { getAnalyticsDashboard, type AnalyticsDashboard } from "@/api/analytics";
import { useCurrencyStore } from "@/stores/currency-store";
import { reportCsv } from "../export-report";

vi.mock("@/api/analytics", () => ({ getAnalyticsDashboard: vi.fn() }));
vi.mock("@/hooks/use-currency", () => ({
  useCurrency: () => ({ rateDescription: "1 USD = 1500 NGN" }),
}));
vi.mock("@/features/inventory/inventory-summary", () => ({
  InventorySummaryCards: () => <p>Inventory totals</p>,
}));
vi.mock("../business-snapshot-card", () => ({
  BusinessSnapshotCard: () => <p>Snapshot details</p>,
}));
vi.mock("../top-customers-card", () => ({
  TopCustomersCard: () => <p>Customer rankings</p>,
}));

const data: AnalyticsDashboard = {
  period: "30d", currency: "NGN", start_date: "2026-03-02", end_date: "2026-03-31",
  revenue: { total_revenue: 800, paid_revenue: 500, growth_rate: -4, pending_revenue: 300, overdue_revenue: 90, average_invoice_value: 200 },
  aging: { current: 210, days_31_60: 90, days_61_90: 0, over_90_days: 0, total_outstanding: 300 },
  customers: { active_customers: 2, total_customers: 3, new_customers: 1, repeat_customer_rate: 50 },
  invoices: { total_invoices: 4, paid_invoices: 2, pending_invoices: 1, awaiting_confirmation: 1, failed_invoices: 0, conversion_rate: 50 },
  monthly_trends: [
    { month: "Feb", expenses: 100, revenue: 75, profit: -25, invoice_count: 2 },
    { month: "Mar", expenses: 25, revenue: 500, profit: 475, invoice_count: 4 },
  ],
};

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}><AnalyticsPage /></QueryClientProvider>);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useCurrencyStore.setState({ currency: "NGN" });
});

it("does not show invalid figures or enable export for incomplete data", async () => {
  vi.mocked(getAnalyticsDashboard).mockResolvedValue({ ...data, aging: { ...data.aging, total_outstanding: Number.NaN } });
  mount();
  expect(await screen.findByRole("alert")).toHaveTextContent(/failed to load/i);
  expect(screen.queryByText(/NaN|undefined/)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /export report/i })).not.toBeInTheDocument();
});

it("shows actual receipts, outstanding without double counting, monthly expenses and follow-up", async () => {
  vi.mocked(getAnalyticsDashboard).mockResolvedValue(data);
  mount();
  expect(screen.getByRole("status")).toHaveTextContent("Loading insights");
  expect(await screen.findByText("₦500")).toBeInTheDocument();
  expect(screen.getByText("₦300")).toBeInTheDocument();
  expect(screen.getByText("-4.0% vs previous period")).toBeInTheDocument();
  expect(screen.getByText("Expenses · Mar")).toBeInTheDocument();
  expect(screen.getByText("₦25")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /₦90 overdue/ })).toHaveAttribute("href", "/dashboard/collections");
  expect(screen.getByText(/1 payment needs confirmation/)).toBeInTheDocument();
});

it("mounts only the selected report and keeps inventory actions available", async () => {
  vi.mocked(getAnalyticsDashboard).mockResolvedValue(data);
  mount();
  const stock = await screen.findByRole("button", { name: /Products & inventory/ });
  expect(screen.queryByText("Snapshot details")).not.toBeInTheDocument();
  fireEvent.click(stock);
  expect(screen.getByText("Inventory totals")).toBeInTheDocument();
  expect(screen.getByText("Review low stock")).toHaveAttribute("href", "/dashboard/inventory?stock=low");
  fireEvent.click(screen.getByRole("button", { name: /Shareable business snapshot/ }));
  expect(stock).toHaveAttribute("aria-expanded", "false");
  expect(screen.getByText("Snapshot details")).toBeInTheDocument();
});

it("retries failures, respects filter changes and omits unavailable comparisons and expenses", async () => {
  vi.mocked(getAnalyticsDashboard).mockRejectedValueOnce(new Error()).mockImplementation(async (period, currency) => ({
    ...data, period: period!, currency: currency!, monthly_trends: [],
    revenue: { ...data.revenue, overdue_revenue: 0 },
  }));
  mount();
  expect(await screen.findByRole("alert")).toHaveTextContent("Failed to load");
  expect(screen.queryByText("Export report")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("Retry insights"));
  await screen.findByText("₦500");
  fireEvent.change(screen.getByLabelText("Insights period"), { target: { value: "all" } });
  fireEvent.change(screen.getByLabelText("Insights currency"), { target: { value: "USD" } });
  expect(await screen.findByText("$500")).toBeInTheDocument();
  expect(getAnalyticsDashboard).toHaveBeenLastCalledWith("all", "USD");
  expect(screen.getByText(/Live:/)).toBeInTheDocument();
  expect(screen.queryByText(/vs previous period|Expenses ·|send reminders/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Monthly trends/ }));
  expect(screen.getByText("No monthly trends available yet.")).toBeInTheDocument();
});

it("opens the customer drilldown directly from repeat customer advice", async () => {
  vi.mocked(getAnalyticsDashboard).mockResolvedValue({
    ...data, invoices: { ...data.invoices, awaiting_confirmation: 0 },
  });
  mount();
  fireEvent.click(await screen.findByText("See customer report"));
  expect(screen.getByText("Customer rankings")).toBeInTheDocument();
});

it("downloads the selected dashboard CSV with numeric values and monthly results", async () => {
  vi.mocked(getAnalyticsDashboard).mockResolvedValue(data);
  const csv = reportCsv(data);
  expect(csv).toContain('"30d","2026-03-02","2026-03-31","NGN"');
  expect(csv).toContain('"revenue","paid revenue",500');
  expect(csv).toContain('"Feb",75,100,-25,2');
  const create = vi.fn(() => "blob:report");
  vi.stubGlobal("URL", class extends URL { static createObjectURL = create; static revokeObjectURL = vi.fn(); });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  mount();
  fireEvent.click(await screen.findByText("Export report"));
  await waitFor(() => expect(click).toHaveBeenCalledOnce());
  expect(create).toHaveBeenCalledWith(expect.any(Blob));
  expect(click.mock.instances[0]).toHaveProperty("download", "insights-30d-NGN-2026-03-31.csv");
});
