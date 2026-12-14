import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StoreDirectory } from "../store-directory";
import type { DirectoryStore, StoreDirectoryResult } from "../store-directory-api";

const shop: DirectoryStore = {
  slug: "fabric-house",
  business_name: "Fabric House",
  logo_url: "https://example.com/logo.png",
  description: "Local fabrics and fashion.",
  location: "Lagos, Lagos",
  matched_products: [],
};
const initialData: StoreDirectoryResult = { page: 1, page_size: 12, total: 1, stores: [shop] };
const reply = (data = initialData) => ({ ok: true, status: 200, json: async () => data });
const advanceSearch = () => act(async () => { vi.advanceTimersByTime(300); });
function setup(props: Partial<ComponentProps<typeof StoreDirectory>> = {}) {
  return render(<StoreDirectory apiBaseUrl="https://api.example.com" initialData={initialData} {...props} />);
}
function search(query: string) {
  fireEvent.change(screen.getByLabelText("Search shops, products or locations"), { target: { value: query } });
}

describe("StoreDirectory", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/stores");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply()));
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("identifies personal sellers without implying business registration", () => {
    setup({ initialData: { ...initialData, stores: [{ ...shop, merchant_tier: "identity", merchant_verified: false }] } });
    expect(screen.getByText("Verified Seller")).toBeVisible();
    expect(screen.queryByText("Verified Business")).toBeNull();
  });

  it.each([true, false, undefined])("shows a badge only with current approval: %s", (merchant_verified) => {
    setup({ initialData: { ...initialData, stores: [{ ...shop, merchant_verified }] } });
    expect(Boolean(screen.queryByText("Verified Business"))).toBe(merchant_verified === true);
  });

  it("shows readable real shop information and totals without re-fetching server results", async () => {
    setup();
    await advanceSearch();
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "1 shop to explore" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Visit Fabric House" })).toHaveAttribute("href", "/store/fabric-house");
    expect(screen.getByText("Lagos, Lagos")).toBeVisible();
    expect(screen.getByText("Local fabrics and fashion.")).toBeVisible();
    expect(screen.queryByText("Protected")).not.toBeInTheDocument();
  });

  it("starts with server-rendered search results for a shared query URL", async () => {
    window.history.replaceState(null, "", "/stores?q=fabric");
    setup({ initialQuery: "fabric" });
    await advanceSearch();
    expect(screen.getByRole("searchbox")).toHaveValue("fabric");
    expect(screen.getByText("Results for “fabric”")).toBeVisible();
    expect(screen.getByRole("button", { name: "Fabrics" })).toHaveAttribute("aria-pressed", "true");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("debounces searches, preserves attribution and displays only supplied matching products", async () => {
    window.history.replaceState(null, "", "/stores?ref=CREATOR");
    vi.mocked(fetch).mockResolvedValue(reply({
      ...initialData, stores: [{ ...shop, matched_products: ["Silk", "Silk", "Linen"] }],
    }) as Response);
    setup();
    search("fab");
    await act(async () => { vi.advanceTimersByTime(200); });
    search("fabric");
    expect(screen.getByRole("heading", { name: "Finding shops…" })).toBeVisible();
    await advanceSearch();
    expect(fetch).toHaveBeenCalledTimes(1);
    const url = new URL(vi.mocked(fetch).mock.calls[0][0].toString());
    expect(url.searchParams.get("q")).toBe("fabric");
    expect(new URLSearchParams(location.search).get("ref")).toBe("CREATOR");
    expect(screen.getByText("Matching products")).toBeVisible();
    expect(screen.getAllByText("Silk")).toHaveLength(1);
    expect(screen.getByText("Linen")).toBeVisible();
  });

  it("treats shortcuts as keyword searches and clearly distinguishes no matches", async () => {
    vi.mocked(fetch).mockResolvedValue(reply({ ...initialData, total: 0, stores: [] }) as Response);
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Services" }));
    await advanceSearch();
    expect(screen.getByRole("searchbox")).toHaveValue("service");
    expect(screen.getByRole("heading", { name: "No shops found" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All shops" }));
    await advanceSearch();
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("link", { name: "Visit Fabric House" })).not.toBeInTheDocument();
    expect(new URLSearchParams(location.search).has("q")).toBe(false);
  });

  it("does not turn a failed request into an empty shop directory and can retry", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce({ ok: false, status: 503 } as Response)
      .mockResolvedValueOnce(reply() as Response);
    setup();
    search("fabric");
    await advanceSearch();
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load the shops.");
    expect(screen.queryByText("No shops found")).not.toBeInTheDocument();
    expect(console.error).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await advanceSearch();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("fabric");
    expect(screen.getByRole("link", { name: "Visit Fabric House" })).toBeVisible();
  });

  it("makes initial server failures explicit and lets buyers retry", async () => {
    setup({ initialData: null });
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByText("More shops are on the way")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await advanceSearch();
    expect(screen.getByRole("heading", { name: "1 shop to explore" })).toBeVisible();
  });

  it("aborts old requests and ignores responses even when the network ignores cancellation", async () => {
    let resolveOld!: (value: Response) => void;
    vi.mocked(fetch)
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValueOnce(reply({ ...initialData, stores: [{ ...shop, business_name: "New Shop" }] }) as Response);
    setup();
    search("old");
    await advanceSearch();
    const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
    search("new");
    expect(signal?.aborted).toBe(true);
    await advanceSearch();
    expect(screen.getByRole("link", { name: "Visit New Shop" })).toBeVisible();
    await act(async () => { resolveOld(reply() as Response); });
    expect(screen.getByRole("link", { name: "Visit New Shop" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Visit Fabric House" })).not.toBeInTheDocument();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("paginates using real totals, updates the URL and restores browser history", async () => {
    vi.mocked(fetch).mockResolvedValue(reply({
      ...initialData, page: 2, total: 13, stores: [{ ...shop, slug: "next-shop", business_name: "Next Shop" }],
    }) as Response);
    setup({ initialData: { ...initialData, total: 13 } });
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await advanceSearch();
    expect(new URL(vi.mocked(fetch).mock.calls[0][0].toString()).searchParams.get("page")).toBe("2");
    expect(new URLSearchParams(location.search).get("page")).toBe("2");
    expect(screen.getByText("Page 2 of 2")).toBeVisible();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(screen.getByRole("heading", { name: "13 shops to explore" })).toHaveFocus();
    window.history.replaceState(null, "", "/stores");
    vi.mocked(fetch).mockResolvedValueOnce(reply({ ...initialData, total: 13 }) as Response);
    fireEvent.popState(window);
    await advanceSearch();
    expect(screen.getByRole("link", { name: "Visit Fabric House" })).toBeVisible();
    expect(screen.getByText("Page 1 of 2")).toBeVisible();
  });

  it("replaces a broken logo with shop initials", () => {
    setup();
    fireEvent.error(screen.getByRole("presentation"));
    expect(screen.queryByRole("presentation")).not.toBeInTheDocument();
    expect(screen.getByText("FH")).toBeVisible();
    expect(screen.getByRole("link", { name: "Visit Fabric House" })).toBeVisible();
  });

  it("explains an out-of-range shared page without claiming that the directory is empty", async () => {
    setup({ initialQuery: "fabric", initialPage: 3, initialData: { ...initialData, page: 3, stores: [] } });
    expect(screen.getByRole("heading", { name: "This page has no shops" })).toBeVisible();
    expect(screen.queryByText("Page 3 of 1")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to first page" }));
    await advanceSearch();
    expect(screen.getByRole("searchbox")).toHaveValue("fabric");
    expect(screen.getByRole("link", { name: "Visit Fabric House" })).toBeVisible();
  });

  it("shows an honest empty-directory state when no shops are listed", () => {
    setup({ initialData: { ...initialData, total: 0, stores: [] } });
    expect(screen.getByRole("heading", { name: "More shops are on the way" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "0 shops to explore" })).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
