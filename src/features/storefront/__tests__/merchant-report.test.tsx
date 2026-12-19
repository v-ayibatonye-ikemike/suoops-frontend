import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import StorePage, { generateMetadata } from "../../../../app/store/[slug]/page";

vi.mock("../confirm-receipt", () => ({ ConfirmReceipt: () => null }));
vi.mock("../order-messages", () => ({ BuyerMessages: () => null }));
vi.mock("../store-reviews", () => ({ StoreReviews: () => null }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it("keeps empty manual stores merchant branded and free of marketplace and checkout controls", async () => {
  const params = Promise.resolve({ slug: "fabric-house" });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ slug: "fabric-house", business_name: "Fabric House", logo_url: "/logo.png",
      online_payments_enabled: false, products: [], hours: {}, location: { address: "123 Street" }, reviews: { count: 0 } }),
  }));
  render(await StorePage({ params }));
  expect(screen.getByRole("heading", { name: "Fabric House" })).toBeVisible();
  expect(screen.getByAltText("Fabric House")).toHaveAttribute("src", "/logo.png");
  expect(screen.queryByText(/Powered by|Explore other stores|previous online order|Closed|123 Street/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Share store" })).toBeNull();
  expect((await generateMetadata({ params })).openGraph?.siteName).toBe("Fabric House");
  screen.getByText("Store support").click();
  expect(screen.getByRole("link", { name: "Report merchant" })).toBeVisible();
});

it.each([true, false])("offers a seller report without an order (offline: %s)", async (offline) => {
  const slug = "fabric-house";
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ slug, offline, online_payments_enabled: true, products: [], location: {}, reviews: { count: 0 } }),
  }));
  render(await StorePage({ params: Promise.resolve({ slug }) }));
  const report = new URL(screen.getByRole<HTMLAnchorElement>("link", { name: "Report merchant" }).href);
  expect(report.protocol).toBe("mailto:");
  expect(report.pathname).toBe("support@suoops.com");
  expect(report.searchParams.get("body")).toContain("https://suoops.com/store/fabric-house");
});
