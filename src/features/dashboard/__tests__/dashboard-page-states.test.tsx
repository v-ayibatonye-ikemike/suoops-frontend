import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import ExpensesPage from "../../../../app/(dashboard)/dashboard/expenses/page";
import EarningsPage from "../../../../app/(dashboard)/dashboard/earnings/page";
import PaymentHistoryPage from "../../../../app/(dashboard)/dashboard/subscription/history/page";
import OcrRemovedPage from "../../../../app/(dashboard)/dashboard/invoices/create-from-photo/page";
import { TeamManagementSection } from "@/features/settings/team-management-section";
import { ProfileSection } from "@/features/settings/profile-section";
import { ProductList } from "@/features/inventory/product-list";
import { LowStockAlertsList } from "@/features/inventory/inventory-summary";
import { CategoryManager } from "@/features/inventory/category-manager";
import { StorefrontInsightsCard } from "@/features/analytics/storefront-insights-card";
import { ConversionFunnelCard } from "@/features/analytics/conversion-funnel-card";
import { TopCustomersCard } from "@/features/analytics/top-customers-card";
import { BusinessSnapshotCard } from "@/features/analytics/business-snapshot-card";
import { PaymentsStorefrontSection } from "@/features/settings/payments-storefront-section";
import TopUpWalletPage from "../../../../app/(dashboard)/dashboard/billing/purchase/page";
import TaxPage from "../../../../app/(dashboard)/dashboard/tax/page";

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), open: vi.fn(), push: vi.fn(), search: "" }));
vi.mock("@/api/client", () => ({ apiClient: { get: state.get, post: state.post } }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: state.push }),
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("@/features/dashboard/new-invoice-provider", () => ({
  useNewInvoiceDrawer: () => ({ open: state.open }),
}));
vi.mock("@/hooks/use-currency", () => ({
  useCurrency: () => ({
    formatWhole: (amount: number) => `NGN ${amount}`,
    formatAmount: (amount: number) => `NGN ${amount}`,
    symbol: "NGN",
  }),
}));

function setup(component: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(<QueryClientProvider client={client}>{component}</QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  state.search = "";
  state.get.mockRejectedValue(new Error("Connection unavailable"));
  state.post.mockRejectedValue(new Error("Connection unavailable"));
});

it("does not describe failed expense requests as an empty period", async () => {
  setup(<ExpensesPage />);
  expect(screen.queryByText("No expenses for this period")).not.toBeInTheDocument();
  expect(await screen.findByText(/could not load expenses/i)).toHaveAttribute("role", "alert");
  expect(screen.queryByText("No expenses for this period")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /retry expenses/i })).toBeVisible();
});

it("recovers the expense list after an explicit retry succeeds", async () => {
  setup(<ExpensesPage />);
  const retry = await screen.findByRole("button", { name: /retry expenses/i });
  state.get.mockImplementation(async (path: string) => ({
    data: path === "/expenses/" ? [] : {
      total_expenses: 0,
      total_revenue: 0,
      actual_profit: 0,
      expense_to_revenue_ratio: 0,
    },
  }));
  fireEvent.click(retry);
  expect(await screen.findByText("No expenses for this period")).toBeVisible();
  expect(screen.queryByText(/could not load expenses/i)).not.toBeInTheDocument();
});

it("opens the exact expense linked from a purchase without changing monthly report scope", async () => {
  state.search = "expense_id=52";
  state.get.mockImplementation(async (path: string) => ({
    data: path === "/expenses/52"
      ? { id: 52, amount: 20, expense_date: "2026-12-09", category: "supplies", description: "Stock purchase" }
      : { total_expenses: 20, total_revenue: 0, actual_profit: -20, expense_to_revenue_ratio: 0 },
  }));
  setup(<ExpensesPage />);
  expect(await screen.findByText("Expense #52")).toBeVisible();
  expect(screen.getByText("Stock purchase")).toBeVisible();
  expect(screen.getByRole("link", { name: "Show all expenses" })).toHaveAttribute("href", "/dashboard/expenses");
  expect(screen.getByText(/Summary figures follow the selected month/i)).toBeVisible();
  expect(state.get).toHaveBeenCalledWith("/expenses/52");
  expect(state.get).not.toHaveBeenCalledWith("/expenses/", expect.anything());
});

it("does not invent zero earnings when earnings cannot be loaded", async () => {
  setup(<EarningsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load.*earnings/i);
  expect(screen.queryByText("Total Earned")).not.toBeInTheDocument();
});

it("does not invent an empty payment history after a request failure", async () => {
  setup(<PaymentHistoryPage />);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load payment history/i);
  expect(screen.queryByText("Total Paid")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: /retry/i })).toBeVisible();
});

it("does not offer to create a team when the existing team could not be checked", async () => {
  setup(<TeamManagementSection />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load.*team/i);
  expect(screen.queryByRole("button", { name: /create team/i })).not.toBeInTheDocument();
});

it("starts profile editing with the current asynchronously loaded name", () => {
  const view = setup(<ProfileSection />);
  view.rerender(<QueryClientProvider client={new QueryClient()}><ProfileSection currentName="Ada Okoro" /></QueryClientProvider>);
  fireEvent.click(screen.getByTitle("Edit name"));
  expect(screen.getByRole("textbox", { name: "Full Name" })).toHaveValue("Ada Okoro");
});

it("opens the working invoice drawer from the retired photo-invoice page", () => {
  setup(<OcrRemovedPage />);
  fireEvent.click(screen.getByRole("button", { name: /create invoice manually/i }));
  expect(state.open).toHaveBeenCalledOnce();
  expect(screen.queryByRole("link", { name: /create invoice manually/i })).not.toBeInTheDocument();
});

it("does not call an inventory request failure an empty product catalogue", async () => {
  setup(<ProductList />);
  expect(await screen.findByText(/could not load products/i)).toHaveAttribute("role", "alert");
  expect(screen.queryByText("No items yet")).not.toBeInTheDocument();
});

it("distinguishes no matching products from an empty catalogue", async () => {
  state.get.mockImplementation(async (path: string) => ({
    data: path.startsWith("/inventory/categories") ? [] : {
      products: [], total: 0, page: 1, page_size: 20, total_pages: 0,
    },
  }));
  setup(<ProductList />);
  expect(await screen.findByText("No items yet")).toBeVisible();
  fireEvent.change(screen.getByRole("textbox", { name: "Search products and services" }), {
    target: { value: "nonexistent" },
  });
  expect(await screen.findByText("No matching items")).toBeVisible();
  expect(screen.queryByText("No items yet")).not.toBeInTheDocument();
});

it("does not claim stock is healthy when alerts could not be loaded", async () => {
  setup(<LowStockAlertsList />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load stock alerts/i);
  expect(screen.queryByText("All products are well stocked!")).not.toBeInTheDocument();
});

it.each([
  [<StorefrontInsightsCard key="storefront" period="30d" currency="NGN" />, /could not load storefront insights/i],
  [<ConversionFunnelCard key="conversion" period="30d" />, /could not load invoice conversion data/i],
  [<TopCustomersCard key="customers" period="30d" currency="NGN" />, /could not load top customers/i],
  [<BusinessSnapshotCard key="snapshot" />, /could not load the business snapshot/i],
])("provides a recoverable failure instead of endless loading or missing analytics (%#)", async (component, message) => {
  setup(component);
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
});

it("does not label failed storefront status as Off or offer enable actions", async () => {
  setup(<PaymentsStorefrontSection />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load storefront/i);
  expect(screen.queryByText("Off")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Enable storefront" })).not.toBeInTheDocument();
});

it("does not display zero wallet balance or start payment before loading the real balance", async () => {
  setup(<TopUpWalletPage />);
  expect(screen.getByRole("button", { name: /^Top up ₦/ })).toBeDisabled();
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load your wallet balance/i);
  expect(screen.getByText("Balance unavailable")).toBeVisible();
  expect(screen.getByRole("button", { name: /^Top up ₦/ })).toBeDisabled();
  expect(state.post).not.toHaveBeenCalled();
});

it("shows category load failures without claiming the categories are empty", async () => {
  setup(<CategoryManager />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/could not load product categories/i);
  expect(screen.queryByText(/No categories yet/)).not.toBeInTheDocument();
});

it("keeps category mutations unavailable to read-only inventory users", async () => {
  state.get.mockResolvedValue({ data: [{ id: 1, name: "Clothes", is_active: true }] });
  setup(<CategoryManager canEdit={false} />);
  expect(await screen.findByText("Clothes")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Add Category" })).not.toBeInTheDocument();
  expect(screen.queryByTitle("Edit category")).not.toBeInTheDocument();
  expect(screen.queryByTitle("Delete category")).not.toBeInTheDocument();
  expect(screen.getByTitle("Category QR code")).toBeVisible();
});

it("shows tax report failures and submits only a valid day after changing months", async () => {
  setup(<TaxPage />);
  expect(await screen.findByText(/Could not load this tax report/)).toHaveAttribute("role", "alert");
  fireEvent.change(screen.getByRole("combobox", { name: "Tax report period" }), { target: { value: "day" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Tax report year" }), { target: { value: "2026" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Tax report month" }), { target: { value: "1" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Tax report day" }), { target: { value: "31" } });
  fireEvent.change(screen.getByRole("combobox", { name: "Tax report month" }), { target: { value: "2" } });
  expect(screen.getByRole("combobox", { name: "Tax report day" })).toHaveValue("28");
  await waitFor(() => expect(state.post).toHaveBeenLastCalledWith("/tax/reports/generate", null, {
    params: { period_type: "day", year: 2026, basis: "paid", force: true, month: 2, day: 28 },
  }));
});
