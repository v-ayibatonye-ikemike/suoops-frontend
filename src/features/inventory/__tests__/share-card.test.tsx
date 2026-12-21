import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { ShareCard } from "../share-card";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn() } }));

afterEach(() => vi.restoreAllMocks());

function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <ShareCard productId={4} productName="Red Velvet Cake" />
  </QueryClientProvider>);
}

it("previews and downloads story and post cards", async () => {
  URL.createObjectURL = vi.fn(() => "blob:card");
  URL.revokeObjectURL = vi.fn();
  vi.mocked(apiClient.get).mockResolvedValue({ data: new Blob(["png"], { type: "image/png" }) });
  mount();
  expect(await screen.findByAltText("Red Velvet Cake share card")).toHaveAttribute("src", "blob:card");
  expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("download", "red-velvet-cake-story.png");
  fireEvent.click(screen.getByRole("radio", { name: "Post" }));
  await waitFor(() => expect(apiClient.get).toHaveBeenLastCalledWith("/inventory/products/4/share-card", {
    params: { layout: "square" }, responseType: "blob",
  }));
});

it("explains what is missing when a card can't be made", async () => {
  vi.mocked(apiClient.get).mockRejectedValue({ response: { status: 400 } });
  mount();
  expect(await screen.findByText(/Turn on your storefront and add a selling price/)).toBeVisible();
});

it("makes a business card for the whole store", async () => {
  URL.createObjectURL = vi.fn(() => "blob:store");
  URL.revokeObjectURL = vi.fn();
  vi.mocked(apiClient.get).mockResolvedValue({ data: new Blob(["png"], { type: "image/png" }) });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <ShareCard productName="Nuts About Cakes" />
  </QueryClientProvider>);
  expect(await screen.findByRole("heading", { name: "Your business card" })).toBeVisible();
  expect(await screen.findByAltText("Nuts About Cakes business card")).toHaveAttribute("src", "blob:store");
  expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("download", "nuts-about-cakes-story.png");
  expect(apiClient.get).toHaveBeenCalledWith("/inventory/storefront/share-card", {
    params: { layout: "story" }, responseType: "blob",
  });
});
