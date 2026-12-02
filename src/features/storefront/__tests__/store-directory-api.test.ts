import { afterEach, describe, expect, it, vi } from "vitest";

import { directoryPage, fetchStoreDirectory } from "../store-directory-api";

const result = {
  page: 1, page_size: 12, total: 1,
  stores: [{ slug: "real-shop", business_name: "Real Shop", logo_url: null, description: null }],
};

describe("shop directory API contract", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("encodes search, requests the correct page and forwards cancellation", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();
    await expect(fetchStoreDirectory("https://api.example.com", " food & drinks ", 2, controller.signal)).resolves.toEqual(result);
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("q")).toBe("food & drinks");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("page_size")).toBe("12");
    expect(fetchMock.mock.calls[0][1]).toEqual({ cache: "no-store", signal: controller.signal });
  });

  it("rejects unsuccessful HTTP responses instead of returning empty results", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));
    await expect(fetchStoreDirectory("https://api.example.com", "", 1)).rejects.toThrow("HTTP 503");
  });

  it.each([
    null,
    { ...result, total: "1" },
    { ...result, page_size: 0 },
    { ...result, stores: {} },
    { ...result, stores: [{ ...result.stores[0], matched_products: [42] }] },
    { ...result, stores: [{ ...result.stores[0], logo_url: 42 }] },
  ])("rejects malformed directory data: %j", async (data) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => data }));
    await expect(fetchStoreDirectory("https://api.example.com", "", 1)).rejects.toThrow("invalid response");
  });

  it("surfaces network failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Network unavailable")));
    await expect(fetchStoreDirectory("https://api.example.com", "", 1)).rejects.toThrow("Network unavailable");
  });

  it("normalizes pagination without accepting invalid page values silently", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(directoryPage(undefined)).toBe(1);
    expect(directoryPage("2")).toBe(2);
    for (const value of ["0", "-1", "1.5", "invalid"]) expect(directoryPage(value)).toBe(1);
    expect(warning).toHaveBeenCalledTimes(4);
  });
});
