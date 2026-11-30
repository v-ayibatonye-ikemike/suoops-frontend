import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";
import SourcingPage from "../page";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));

const product = {
  id: "123456",
  channel: "1688",
  title: { original: "Notebook", translated: "Notebook" },
  price: { display_amount: 12.5, promotion_amount: null, original_amount: null },
};

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><SourcingPage /></QueryClientProvider>);
}

async function search() {
  const button = await screen.findByRole("button", { name: "Search products" });
  await waitFor(() => expect(screen.getByLabelText("Product keyword")).toBeEnabled());
  fireEvent.change(screen.getByLabelText("Product keyword"), { target: { value: "notebooks" } });
  fireEvent.click(button);
}

describe("Read-only live sourcing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({ data: { available: true, message: "Ready" } });
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { channel: "1688", page: 1, page_size: 12, total: 1, items: [product] },
    });
  });

  it("does not spend trial units on page load or typing", async () => {
    setup();
    await waitFor(() => expect(screen.getByLabelText("Product keyword")).toBeEnabled());
    fireEvent.change(screen.getByLabelText("Product keyword"), { target: { value: "notebooks" } });
    expect(apiClient.post).not.toHaveBeenCalled();
    expect(screen.getByText(/Purchasing, payments and inventory imports are not available/)).toBeVisible();
  });

  it("searches explicitly and loads SKU details without write actions", async () => {
    setup();
    await search();
    expect(await screen.findByRole("button", { name: "View SKU details: Notebook" })).toBeVisible();
    expect(apiClient.post).toHaveBeenCalledWith("/sourcing/products/search", {
      keyword: "notebooks", channel: "1688", page: 1, page_size: 12,
    });
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {
      product: { ...product, variants: [{
        sku_id: "sku-red", attributes: [{ name: "Color", value: "Red" }],
        price: { display_amount: 0, promotion_amount: null, original_amount: null },
        stock: 0, min_order_quantity: null,
      }] },
    } });
    fireEvent.click(screen.getByRole("button", { name: "View SKU details: Notebook" }));
    expect(await screen.findByText("Out of stock")).toBeVisible();
    expect(screen.getByText("Not provided")).toBeVisible();
    expect(screen.getByText("Color: Red")).toBeVisible();
    expect(apiClient.post).toHaveBeenLastCalledWith("/sourcing/products/detail", { channel: "1688", id: "123456" });
    expect(screen.queryByRole("button", { name: /buy|pay|import/i })).not.toBeInTheDocument();
  });

  it("blocks discovery when the account is not enabled", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { available: false, message: "Pilot access required." } });
    setup();
    expect(await screen.findByText("Pilot access required.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Search products" })).toBeDisabled();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("surfaces authorization or quota errors without automatic retries", async () => {
    vi.mocked(apiClient.post).mockRejectedValue({
      isAxiosError: true, response: { status: 503, data: { detail: "Marketplace authorization required." } },
    });
    setup();
    await search();
    expect(await screen.findByRole("alert")).toHaveTextContent("Marketplace authorization required.");
    expect(apiClient.post).toHaveBeenCalledOnce();
  });

  it("shows empty search and unknown prices without inventing values", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {
      channel: "1688", page: 1, page_size: 12, total: 0, items: [],
    } });
    setup();
    await search();
    expect(await screen.findByText(/No products found/)).toBeVisible();
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: {
      channel: "1688", page: 1, page_size: 12, total: 1,
      items: [{ ...product, price: { display_amount: null, original_amount: null, promotion_amount: null } }],
    } });
    fireEvent.click(screen.getByRole("button", { name: "Search products" }));
    expect(await screen.findByText("Price not provided")).toBeVisible();
  });

  it("paginates using the submitted keyword and channel, not an edited draft", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: {
      channel: "1688", page: 1, page_size: 12, total: 24, items: [product],
    } });
    setup();
    await search();
    await screen.findByRole("button", { name: "View SKU details: Notebook" });
    fireEvent.change(screen.getByLabelText("Product keyword"), { target: { value: "bags" } });
    fireEvent.change(screen.getByLabelText("Marketplace"), { target: { value: "taobao" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(apiClient.post).toHaveBeenLastCalledWith("/sourcing/products/search", {
      keyword: "notebooks", channel: "1688", page: 2, page_size: 12,
    }));
  });
});
