import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { getCustomerInsights } from "@/api/analytics";
import { getStorefront } from "@/api/payments-storefront";
import { toast } from "react-hot-toast";
import { SellerWorklist } from "../seller-worklist";
import { CustomerActivity } from "../customer-activity";
import { ProductList } from "@/features/inventory/product-list";

const actions = vi.hoisted(() => ({ openDraft: vi.fn() }));
vi.mock("../new-invoice-provider", () => ({ useNewInvoiceDrawer: () => actions }));
vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock("@/api/analytics", () => ({ getCustomerInsights: vi.fn() }));
vi.mock("@/api/payments-storefront", () => ({ getStorefront: vi.fn() }));
vi.mock("react-hot-toast", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/hooks/use-currency", () => ({ useCurrency: () => ({ formatAmount: String }) }));

const customer = {
  id: 1, name: "Ada", phone: "+2348012345678", email: "ada@example.test", total_spent: 2500,
  invoice_count: 2, paid_count: 1, payment_rate: 50, last_purchase_days_ago: 40,
  status: "at_risk" as const,
};
const history = { customers: [customer], summary: {}, dormant_customers: [customer], total_analyzed: 1 };
const summary = {
  total_products: 4, active_products: 4, low_stock_count: 2, out_of_stock_count: 1,
  total_stock_value: 100, total_potential_revenue: 150, categories_count: 1,
};

function setup(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return client;
}

beforeEach(() => {
  vi.resetAllMocks();
  actions.openDraft.mockReturnValue(true);
  vi.mocked(getCustomerInsights).mockResolvedValue(history);
  vi.mocked(getStorefront).mockResolvedValue({
    enabled: true, slug: "test-shop", link: "https://suoops.com/store/test-shop", description: null,
  });
  vi.mocked(apiClient.get).mockImplementation(async (path) => {
    if (path.includes("/summary")) return { data: summary };
    if (path.includes("/categories")) return { data: [] };
    if (path.includes("/products")) return { data: { products: [], total: 0, page: 1, page_size: 20, total_pages: 0 } };
    throw new Error(`Unexpected preview request: ${path}`);
  });
});

describe("Seller daily work", () => {
  it.each([
    [1, 2, "out", "Review out-of-stock items"],
    [0, 2, "low", "Review low stock"],
    [0, 0, "all", "Open your catalogue"],
  ])("prioritises actual stock needs (%s, %s)", async (out, low, filter, label) => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { ...summary, out_of_stock_count: out, low_stock_count: low } });
    setup(<SellerWorklist />);
    expect(await screen.findByRole("link", { name: label })).toHaveAttribute("href", `/dashboard/inventory?stock=${filter}`);
    expect(screen.getByRole("link", { name: "Manage and share your shop" }))
      .toHaveAttribute("href", "/dashboard/settings#storefront");
  });

  it("does not describe failed checks as healthy stock or a disabled shop", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error("offline"));
    vi.mocked(getStorefront).mockRejectedValue(new Error("offline"));
    setup(<SellerWorklist />);
    expect(await screen.findByText(/Could not check stock/)).toHaveAttribute("role", "alert");
    expect(await screen.findByText(/Could not check your storefront/)).toHaveAttribute("role", "alert");
    expect(screen.queryByText(/No low-stock/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Set up your shop" })).not.toBeInTheDocument();
    vi.mocked(apiClient.get).mockResolvedValue({ data: summary });
    fireEvent.click(screen.getByRole("button", { name: "Retry stock" }));
    expect(await screen.findByRole("link", { name: "Review out-of-stock items" })).toBeVisible();
  });

  it.each(["low", "out"] as const)("applies the %s stock entry filter to the actual product query", async (filter) => {
    setup(<ProductList initialStockFilter={filter} />);
    expect(screen.getByRole("combobox", { name: "Stock level" })).toHaveValue(filter);
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith(expect.stringContaining(`${filter === "low" ? "low_stock_only" : "out_of_stock_only"}=true`)));
    expect(await screen.findByText("No matching items")).toBeVisible();
    expect(screen.queryByText("No items yet")).not.toBeInTheDocument();
  });

  it("does not fetch or offer owner-only shop setup to a team member", async () => {
    setup(<SellerWorklist manageShop={false} />);
    expect(await screen.findByRole("link", { name: "Review out-of-stock items" })).toBeVisible();
    expect(getStorefront).not.toHaveBeenCalled();
    expect(screen.queryByRole("link", { name: /your shop/ })).not.toBeInTheDocument();
  });
});

describe("Repeat-customer invoicing", () => {
  it("loads only on request, searches all customers, and preserves both saved contact methods", async () => {
    setup(<CustomerActivity />);
    expect(getCustomerInsights).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Customers & repeat sales"));
    expect(await screen.findByText("Ada")).toBeVisible();
    expect(getCustomerInsights).toHaveBeenCalledWith(20, { offset: 0, search: "" });
    expect(screen.getByText(/Search all customers with invoice history/)).toBeVisible();
    expect(screen.getByText(/Last invoice 40 days ago/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Create another invoice for Ada" }));
    expect(actions.openDraft).toHaveBeenCalledWith({
      customer_name: "Ada", customer_phone: "+2348012345678", customer_email: "ada@example.test", currency: "NGN", lines: [],
    });
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("searches on the server and protects an already-open draft", async () => {
    setup(<CustomerActivity />);
    fireEvent.click(screen.getByText("Customers & repeat sales"));
    await screen.findByText("Ada");
    vi.mocked(getCustomerInsights).mockResolvedValueOnce({ ...history, customers: [] });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Not here" } });
    expect(await screen.findByText(/No matching customers. Try another/)).toBeVisible();
    expect(getCustomerInsights).toHaveBeenLastCalledWith(20, { offset: 0, search: "Not here" });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "801234" } });
    actions.openDraft.mockReturnValue(false);
    fireEvent.click(await screen.findByRole("button", { name: "Create another invoice for Ada" }));
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Finish or close"));
  });

  it("pages beyond the first batch and resets the page when searching", async () => {
    vi.mocked(getCustomerInsights).mockResolvedValue({ ...history, total_customers: 121, has_more: true });
    setup(<CustomerActivity />);
    fireEvent.click(screen.getByText("Customers & repeat sales"));
    await screen.findByText("Ada");
    fireEvent.click(screen.getByRole("button", { name: "Next customers" }));
    await waitFor(() => expect(getCustomerInsights).toHaveBeenLastCalledWith(20, { offset: 20, search: "" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ada@" } });
    await waitFor(() => expect(getCustomerInsights).toHaveBeenLastCalledWith(20, { offset: 0, search: "ada@" }));
  });

  it("distinguishes a failed request from no customer history and recovers on retry", async () => {
    vi.mocked(getCustomerInsights).mockRejectedValueOnce(new Error("offline"));
    setup(<CustomerActivity />);
    fireEvent.click(screen.getByText("Customers & repeat sales"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load customer activity");
    expect(screen.queryByText(/No customer invoice history yet/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry customers" }));
    expect(await screen.findByText("Ada")).toBeVisible();
  });
});
