import { afterEach, describe, expect, it, vi } from "vitest";

import { getPublicStats, getPublicTestimonials } from "./public";

describe("getPublicTestimonials", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns testimonials from a successful response", async () => {
    const testimonials = [{ id: 1, text: "Useful" }];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => testimonials })
    );

    await expect(getPublicTestimonials()).resolves.toEqual(testimonials);
  });

  it.each([
    ["HTTP error", vi.fn().mockResolvedValue({ ok: false })],
    ["network error", vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))],
    ["malformed response", vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) })],
  ])("returns an empty list for %s", async (_label, fetchMock) => {
    vi.stubGlobal("fetch", fetchMock);

    await expect(getPublicTestimonials()).resolves.toEqual([]);
  });
});
describe("getPublicStats", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns the invoicing business count", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ businesses_invoicing: 42 }) }));
    await expect(getPublicStats()).resolves.toEqual({ businesses_invoicing: 42 });
  });

  it.each([
    ["HTTP error", vi.fn().mockResolvedValue({ ok: false })],
    ["network error", vi.fn().mockRejectedValue(new TypeError("Failed to fetch"))],
    ["malformed response", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ businesses_invoicing: "42" }) })],
  ])("returns null for %s so no number is shown", async (_label, fetchMock) => {
    vi.stubGlobal("fetch", fetchMock);
    await expect(getPublicStats()).resolves.toBeNull();
  });
});
