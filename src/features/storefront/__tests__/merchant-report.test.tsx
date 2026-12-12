import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import StorePage from "../../../../app/store/[slug]/page";

vi.mock("../confirm-receipt", () => ({ ConfirmReceipt: () => null }));
vi.mock("../order-messages", () => ({ BuyerMessages: () => null }));
vi.mock("../store-reviews", () => ({ StoreReviews: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([true, false])("offers a seller report without an order (offline: %s)", async (offline) => {
  const slug = "fabric-house";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ slug, offline, products: [], location: {}, reviews: { count: 0 } }),
  }));
  render(await StorePage({ params: Promise.resolve({ slug }) }));
  const report = new URL(screen.getByRole<HTMLAnchorElement>("link", { name: "Report merchant" }).href);
  expect(report.protocol).toBe("mailto:");
  expect(report.pathname).toBe("support@suoops.com");
  expect(report.searchParams.get("body")).toContain("https://suoops.com/store/fabric-house");
});
