import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import Storefronts from "../../../../support-suoops/app/admin/storefronts/page";

const auth = vi.hoisted(() => ({ authFetch: vi.fn() }));
vi.mock("next/link", () => ({ default: "a" }));
vi.mock("../../../../support-suoops/node_modules/next/link", () => ({ default: "a" }));
vi.mock("../../../../support-suoops/app/admin/auth-context", () => ({ useAdminAuth: () => auth }));

it("separates search blockers from missing badges and filters for unverified listings", async () => {
  const store = {
    id: 1, name: "Example", store_status: "active", gmv: 0, risk_flags: ["no_sales"],
    merchant_tier: "basic", not_live_reasons: [], verification_reasons: ["Business verification not submitted"],
  };
  const counts = { total: 2, hidden: 1, live: 1, live_unverified: 1 };
  auth.authFetch.mockResolvedValueOnce(Response.json({
    counts, total: 2, page_size: 25,
    storefronts: [store, { ...store, id: 2, name: "Incomplete", merchant_tier: "identity", not_live_reasons: ["No logo"], verification_reasons: [] }],
  })).mockResolvedValueOnce(Response.json({ counts, total: 1, page_size: 25, storefronts: [store] }));
  render(<Storefronts />);
  const [live, hidden] = await screen.findAllByRole("article");
  expect(within(hidden).getByText("No logo")).toBeVisible();
  expect(within(hidden).getByText("Verified Seller")).toBeVisible();
  expect(within(live).getByText("No badge: Business verification not submitted")).toBeVisible();
  expect(within(live).getByText("Live in search")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /Live without badge/ }));
  expect(await screen.findByText("1 store")).toBeVisible();
  expect(screen.queryByText("Incomplete")).toBeNull();
  expect(new URL(auth.authFetch.mock.calls[1][0]).searchParams.get("criteria")).toBe("live_unverified");
});

it("does not show a false live status with outdated diagnostics", async () => {
  auth.authFetch.mockResolvedValueOnce(Response.json({ counts: { live: 0 }, storefronts: [] }));
  render(<Storefronts />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Search visibility checks are unavailable");
});
