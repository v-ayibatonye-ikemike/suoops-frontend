import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { BusinessHub } from "../merchant-hub";
import { PaymentsStorefrontSection } from "../payments-storefront-section";
import { ShareStore } from "@/features/storefront/share-store";
import StoreOrders from "../../../../app/(dashboard)/dashboard/storefront/orders/page";
import { apiClient } from "@/api/client";
import { copyText } from "@/lib/download";
vi.mock("@/lib/download", () => ({ copyText: vi.fn() }));
vi.mock("@/features/stays/stays-link", () => ({ StaysLink: () => null }));

const api = vi.hoisted(() => ({
  store: vi.fn(), bank: vi.fn(), level: vi.fn(), insights: vi.fn(),
}));
vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(async () => ({ data: { business_name: "Lagos Fruit" } })) } }));
vi.mock("@/api/merchant-verification", () => ({ getMerchantVerification: api.level }));
vi.mock("@/api/analytics", () => ({ getStorefrontInsights: api.insights }));
vi.mock("@/api/storefront-requests", async original => ({
  ...await original<typeof import("@/api/storefront-requests")>(), getRequests: async () => ({ items: [], total: 0 }),
  getActiveOrders: async () => ({ items: [], total: 0 }), getOrderSchedule: async () => [],
  getTopCustomers: async () => ({ days: 90, store_link: null, customers: [] }),
}));
vi.mock("@/api/bank-details", () => ({ getBankDetails: api.bank }));
vi.mock("@/api/payments-storefront", async original => ({
  ...await original<typeof import("@/api/payments-storefront")>(), getStorefront: api.store,
}));
const url = "https://suoops.com/store/lagos-fruit";
beforeEach(() => {
  api.insights.mockClear();
  window.history.replaceState(null, "", "/dashboard/storefront");
  api.level.mockResolvedValue({ tier: "business", profile_business: "Lagos Fruit" });
  api.store.mockResolvedValue({ enabled: true, has_logo: true, link: url, listable_product_count: 8,
    description: "Fruit", state: "Lagos", hours: { "0": { open: "09:00", close: "17:00" } } });
  api.bank.mockResolvedValue({ is_configured: true, online_payments_enabled: true, bank_name: "Bank",
    account_name: "Lagos Fruit", account_number: "1234567890" });
  api.insights.mockResolvedValue({ orders: 12, gmv: 20000 });
});
function mount(view = <BusinessHub />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{view}</QueryClientProvider>);
}
it("finds storefront sales beyond a page of unrelated invoices", async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { items: [{ invoice_id: "local", channel: "dashboard" }], skip: 0, limit: 50, has_more: true } })
    .mockResolvedValueOnce({ data: { items: [{ invoice_id: "shop-2", channel: "storefront" }], skip: 50, limit: 50, has_more: false } });
  mount(<StoreOrders />);
  fireEvent.click(await screen.findByRole("button", { name: /Check older/ }));
  expect(await screen.findByRole("link", { name: /shop-2/ })).toHaveAttribute("href", "/dashboard/invoices/shop-2");
  expect(screen.queryByText("local")).toBeNull();
  expect(apiClient.get).toHaveBeenLastCalledWith("/invoices/", { params: { invoice_type: "revenue", skip: 50, limit: 50, channel: "storefront" } });
});
it("falls back to clipboard without native sharing", async () => {
  vi.mocked(copyText).mockResolvedValueOnce(true);
  mount(<ShareStore title="Fruit" url={url} />);
  fireEvent.click(screen.getByRole("button", { name: "Share store" }));
  expect(await screen.findByText("Link copied")).toBeVisible();
  expect(copyText).toHaveBeenCalledWith(url);
});
it("separates store status from reporting in Insights", async () => {
  api.store.mockResolvedValueOnce({ enabled: true, link_active: true, live_in_search: false, link: url, listable_product_count: 0 });
  api.bank.mockResolvedValueOnce({ online_payments_enabled: false });
  mount(<PaymentsStorefrontSection />);
  expect(await screen.findByRole("link", { name: /store performance in Insights/ })).toHaveAttribute("href", "/dashboard/analytics");
  expect(api.insights).not.toHaveBeenCalled();
  expect(screen.getByText("No listed items")).toBeVisible();
  expect(screen.getByRole("link", { name: "Manage inventory" })).toHaveAttribute("href", "/dashboard/inventory");
  expect(screen.queryByRole("button", { name: /Share store|QR code/ })).toBeNull();
});
it.each([true, false])("uses marketplace eligibility, not an active link, for search status (%s)", async live => {
  api.store.mockResolvedValueOnce({ enabled: true, link_active: true, live_in_search: live, link: url, listable_product_count: 1 });
  mount(<PaymentsStorefrontSection />);
  expect(await screen.findByText(live ? "Live in search" : "Link only")).toBeVisible();
  expect(screen.getByRole("button", { name: "Share store" })).toBeVisible();
});
it("removes setup for a completed business but leaves management links", async () => {
  mount();
  expect(await screen.findByText("Business verified")).toBeVisible();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByRole("link", { name: "Team members" })).toHaveAttribute("href", "/dashboard/settings#team");
  expect(screen.queryByRole("link", { name: /My Storefront|Payment methods|Bank account/ })).toBeNull();
});
it("distinguishes identity-only from business approval", async () => {
  api.level.mockResolvedValueOnce({ tier: "identity", profile_business: "Lagos Fruit" });
  mount();
  expect(await screen.findByText("Identity verified")).toBeVisible();
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByText(/registered business \(optional\)/)).toBeVisible();
});
it("offers only missing setup steps", async () => {
  api.store.mockResolvedValueOnce({ enabled: false, has_logo: false });
  mount();
  expect(await screen.findByRole("progressbar")).toHaveAttribute("value", "2");
  expect(screen.getByRole("link", { name: /Business logo/ })).toHaveAttribute("href", "/dashboard/settings#logo");
  expect(screen.queryByRole("link", { name: "Logo & branding" })).toBeNull();
});
it("only opens editing after the information link is selected", async () => {
  mount(<PaymentsStorefrontSection />);
  expect(await screen.findByRole("link", { name: "Store information" })).toBeVisible();
  expect(screen.queryByText("Storefront setup checklist")).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Store link" })).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: "Store information" }));
  expect(await screen.findByRole("textbox", { name: "Store link" })).toBeVisible();
  expect(screen.queryByText("Hide storefront")).toBeNull();
});
it("shares the public store URL only", () => {
  const share = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "share", { value: share, configurable: true });
  try {
    mount(<ShareStore title="Lagos Fruit" url={url} />);
    fireEvent.click(screen.getByRole("button", { name: "Share store" }));
    expect(share).toHaveBeenCalledWith({ url, title: "Lagos Fruit" });
    expect(screen.getByRole("link", { name: "Share on WhatsApp" })).toHaveAttribute("href", `https://wa.me/?text=${encodeURIComponent(`Lagos Fruit ${url}`)}`);
  } finally { Reflect.deleteProperty(navigator, "share"); }
});
