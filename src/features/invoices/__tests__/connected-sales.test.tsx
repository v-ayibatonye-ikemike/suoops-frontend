import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { useCreateInvoice } from "../use-create-invoice";
import { useCreateQuickSale } from "../use-quick-sale";
import { useCreateProduct, useUpdateProduct, useDeleteProduct } from "@/features/inventory/use-inventory";

vi.mock("@/api/client", () => ({
  apiClient: { post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/gtag-events", () => ({ trackInvoiceCreated: vi.fn() }));

const keys = [
  ["invoices"], ["invoice-quota"], ["currentUser"], ["cash-position"], ["activationState"],
  ["customer-insights", 100], ["inventory", "summary"], ["inventory", "low-stock"],
  ["storefrontStatus"],
];

function setup() {
  const client = new QueryClient();
  keys.forEach((key) => client.setQueryData(key, { existing: true }));
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return {
    client,
    ...renderHook(() => ({
      invoice: useCreateInvoice(), sale: useCreateQuickSale(),
      product: useCreateProduct(), updateProduct: useUpdateProduct(), deleteProduct: useDeleteProduct(),
    }), { wrapper }),
  };
}

beforeEach(() => vi.resetAllMocks());

it.each(["invoice", "sale"] as const)("refreshes connected views only after a confirmed %s", async (kind) => {
  let resolve!: (value: { data: { invoice_id: string } }) => void;
  vi.mocked(apiClient.post).mockReturnValue(new Promise((done) => { resolve = done; }));
  const { client, result } = setup();
  act(() => {
    if (kind === "sale") result.current.sale.mutate({ amount: 2500, payment_method: "cash" });
    else result.current.invoice.mutate({ invoice_type: "revenue", amount: 2500, customer_name: "Ada", lines: [] });
  });
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledOnce());
  if (kind === "invoice") {
    expect(apiClient.post).toHaveBeenCalledWith("/invoices/",
      expect.objectContaining({ invoice_type: "revenue" }), { params: { async_pdf: false } });
  }
  expect(client.getQueryState(["cash-position"])?.isInvalidated).toBe(false);
  await act(async () => resolve({ data: { invoice_id: "INV-TEST" } }));
  await waitFor(() => expect(result.current[kind].isSuccess).toBe(true));
  for (const key of keys.filter(([key]) => key !== "storefrontStatus")) {
    expect(client.getQueryState(key)?.isInvalidated, key.join("/")).toBe(true);
  }
});

it("does not fabricate changed totals or activation after a rejected sale", async () => {
  vi.mocked(apiClient.post).mockRejectedValue(new Error("offline"));
  const { client, result } = setup();
  act(() => result.current.sale.mutate({ amount: 2500, payment_method: "cash" }));
  await waitFor(() => expect(result.current.sale.isError).toBe(true));
  for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(false);
});

it.each(["product", "updateProduct", "deleteProduct"] as const)(
  "refreshes stock, setup and shop readiness after %s", async (kind) => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { id: 1 } });
    vi.mocked(apiClient.patch).mockResolvedValue({ data: { id: 1 } });
    vi.mocked(apiClient.delete).mockResolvedValue({ data: {} });
    const { client, result } = setup();
    act(() => {
      if (kind === "product") result.current.product.mutate({ sku: "RICE", name: "Rice", selling_price: 2500 });
      else if (kind === "updateProduct") result.current.updateProduct.mutate({ id: 1, selling_price: 3000 });
      else result.current.deleteProduct.mutate(1);
    });
    await waitFor(() => expect(result.current[kind].isSuccess).toBe(true));
    for (const key of keys.filter(([key]) => ["inventory", "activationState", "storefrontStatus"].includes(String(key)))) {
      expect(client.getQueryState(key)?.isInvalidated, key.join("/")).toBe(true);
    }
  },
);
