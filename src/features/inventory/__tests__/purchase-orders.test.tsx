import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { PurchaseOrders } from "../purchase-orders";
import type { PurchaseOrder } from "../types";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));

let orders: PurchaseOrder[];
const products = [{
  id: 11, name: "Soap", sku: "SOAP", track_stock: true, is_active: true,
  quantity_in_stock: 0, cost_price: 10, selling_price: 25, reorder_quantity: 5,
}];
const financialKeys = ["expenses", "expenseStats", "cash-position", "analytics", "taxReport", "taxExpenses", "inventory-advice"];

function setup(canEdit = true, initiallyOpen = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  financialKeys.forEach((key) => client.setQueryData([key], { saved: true }));
  render(<QueryClientProvider client={client}><PurchaseOrders canEdit={canEdit} initiallyOpen={initiallyOpen} /></QueryClientProvider>);
  return client;
}

beforeEach(() => {
  vi.resetAllMocks();
  orders = [{
    id: 1, order_number: "PO-SOAP", status: "draft", supplier_id: null, supplier_name: null,
    total_amount: "20.00", expense_id: null,
    lines: [{ product_id: 11, product_name: "Soap", quantity: 2, quantity_received: 0, unit_cost: "10.00" }],
  }];
  vi.mocked(apiClient.get).mockImplementation(async (path) => {
    if (path.includes("/purchase-orders")) return { data: { orders: structuredClone(orders), total: orders.length, page: 1, page_size: 20 } };
    if (path.includes("/suppliers")) return { data: [{ id: 2, name: "Wholesaler", is_active: true }] };
    if (path.includes("/products")) return { data: { products, total: 1, page: 1, total_pages: 1, page_size: 20 } };
    throw new Error(`Unexpected request ${path}`);
  });
  vi.mocked(apiClient.post).mockImplementation(async (path) => {
    if (path.endsWith("/receive")) {
      orders = [{ ...orders[0], status: "received", lines: [{ ...orders[0].lines[0], quantity_received: 2 }] }];
      return { data: structuredClone(orders[0]) };
    }
    if (path.endsWith("/expense")) {
      orders = [{ ...orders[0], expense_id: 52 }];
      return { data: { id: 52 } };
    }
    if (path === "/inventory/purchase-orders") return { data: { ...orders[0], order_number: "PO-NEW" } };
    if (path === "/inventory/suppliers") return { data: { id: 2, name: "Wholesaler" } };
    throw new Error(`Unexpected write ${path}`);
  });
});
afterEach(cleanup);

it("keeps the existing order API on demand", async () => {
  setup(true, false);
  expect(apiClient.get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Suppliers, purchase orders & receiving"));
  expect(await screen.findByText("PO-SOAP")).toBeVisible();
});

it("connects receiving to an explicitly confirmed expense and refreshes financial views", async () => {
  const client = setup();
  await screen.findByText("PO-SOAP");
  fireEvent.click(screen.getByRole("button", { name: "Receive all goods" }));
  expect(apiClient.post).not.toHaveBeenCalled();
  expect(screen.getByText(/This updates stock, not supplier payments/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Confirm goods received" }));
  expect(await screen.findByRole("button", { name: "Record supplier payment" })).toBeVisible();
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith("/inventory/purchase-orders/1/receive");
  fireEvent.click(screen.getByRole("button", { name: "Record supplier payment" }));
  expect(screen.getByRole("button", { name: "Save purchase expense" })).toBeDisabled();
  fireEvent.click(screen.getByRole("checkbox", { name: /The supplier has already been paid/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save purchase expense" }));
  expect(await screen.findByText(/Purchase expense #52 saved/)).toBeVisible();
  expect(apiClient.post).toHaveBeenLastCalledWith("/inventory/purchase-orders/1/expense", {
    amount: 20, expense_date: expect.any(String), category: "supplies",
    description: "Stock purchase PO-SOAP", merchant: "Stock supplier",
  });
  for (const key of financialKeys) expect(client.getQueryState([key])?.isInvalidated, key).toBe(true);
  expect(screen.getByRole("link", { name: "View expenses" })).toHaveAttribute("href", "/dashboard/expenses?expense_id=52");
  orders = [{ ...orders[0], expense_id: null }];
  await waitFor(() => expect(screen.getByRole("button", { name: "Refresh purchases" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Refresh purchases" }));
  expect(await screen.findByRole("button", { name: "Record supplier payment" })).toBeVisible();
  expect(screen.queryByText(/Purchase expense #52 saved/)).not.toBeInTheDocument();
});

it("lets read-only members inspect existing orders without exposing write forms", async () => {
  setup(false);
  expect(await screen.findByText("PO-SOAP")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Receive all goods" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Find a product to reorder")).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
});

it("links spending recorded elsewhere without posting another expense or changing stock", async () => {
  orders = [{ ...orders[0], status: "received" }];
  vi.mocked(apiClient.post).mockImplementation(async (path) => {
    if (path !== "/inventory/purchase-orders/1/expense/link") throw new Error(`Unexpected write ${path}`);
    orders = [{ ...orders[0], expense_id: 73 }];
    return { data: structuredClone(orders[0]) };
  });
  setup();
  fireEvent.click(await screen.findByText("Already recorded? Link an existing expense"));
  fireEvent.change(screen.getByLabelText("Existing expense ID"), { target: { value: "73" } });
  fireEvent.click(screen.getByRole("button", { name: "Link saved expense" }));
  expect(await screen.findByText(/Purchase expense #73 saved/)).toBeVisible();
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith("/inventory/purchase-orders/1/expense/link", { expense_id: 73 });
  expect(screen.getByRole("link", { name: "View expenses" })).toHaveAttribute("href", "/dashboard/expenses?expense_id=73");
});

it("creates a supplier using the existing endpoint and assigns it to the saved order", async () => {
  vi.mocked(apiClient.patch).mockImplementation(async () => {
    orders = [{ ...orders[0], supplier_id: 2, supplier_name: "Wholesaler" }];
    return { data: orders[0] };
  });
  setup();
  await screen.findByText("PO-SOAP");
  fireEvent.click(screen.getByText("Add a supplier"));
  fireEvent.change(screen.getByLabelText("Supplier name"), { target: { value: "Wholesaler" } });
  fireEvent.click(screen.getByRole("button", { name: "Save supplier" }));
  expect(await screen.findByText(/Supplier saved/)).toBeVisible();
  expect(apiClient.post).toHaveBeenCalledWith("/inventory/suppliers", { name: "Wholesaler", phone: undefined });
  fireEvent.change(screen.getByRole("combobox", { name: "Supplier for PO-SOAP" }), { target: { value: "2" } });
  await waitFor(() => expect(apiClient.patch).toHaveBeenCalledWith("/inventory/purchase-orders/1", { supplier_id: 2 }));
});

it("drafts a reorder with the chosen quantity instead of recording a purchase or payment", async () => {
  setup();
  fireEvent.click(await screen.findByRole("button", { name: /Reorder Soap/ }));
  expect(screen.getByLabelText("Order quantity")).toHaveValue(5);
  fireEvent.change(screen.getByLabelText("Order quantity"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Save purchase draft" }));
  expect(await screen.findByText(/Draft PO-NEW saved/)).toBeVisible();
  expect(apiClient.post).toHaveBeenCalledExactlyOnceWith("/inventory/purchase-orders", {
    product_ids: [11], quantities: { 11: 3 },
  });
});

it("leaves a failed receiving attempt open without claiming that stock changed", async () => {
  vi.mocked(apiClient.post).mockRejectedValueOnce({
    isAxiosError: true, response: { data: { detail: "The order contains an inactive product" } },
  });
  setup();
  fireEvent.click(await screen.findByRole("button", { name: "Receive all goods" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm goods received" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("The order contains an inactive product");
  expect(screen.queryByRole("button", { name: "Record supplier payment" })).not.toBeInTheDocument();
});
