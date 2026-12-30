import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { issueDraftInvoice } from "@/api/storefront-requests";
import { nicheShortcut } from "../home/niche-shortcut";
import { SellerWorklist } from "../seller-worklist";
import { StoreCard } from "../home/store-card";

const data = vi.hoisted(() => ({
  usage: { business_niche: "retail", bank_details_set: true } as Record<string, unknown>,
  requests: { items: [] as unknown[], total: 0 },
  store: { enabled: false, slug: null, link: null } as Record<string, unknown>,
  payments: { enabled: false } as Record<string, unknown>,
}));

const { ok, idle } = vi.hoisted(() => ({
  ok: (value: unknown) => ({ data: value, isLoading: false, isError: false, refetch: () => undefined }),
  idle: () => ({ data: undefined, isLoading: false, isError: false, refetch: () => undefined }),
}));

vi.mock("@/api/storefront-requests", async (orig) => ({
  ...(await orig<typeof import("@/api/storefront-requests")>()),
  issueDraftInvoice: vi.fn(),
}));
vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(async () => ({ data: { name: "Ada Stores" } })) } }));
vi.mock("@/features/inventory/use-inventory", () => ({
  useInventorySummary: () => ok({ out_of_stock_count: 0, low_stock_count: 0 }),
}));
vi.mock("../home/use-home-data", () => ({
  useHomeTools: () => ({ usage: ok(data.usage), tools: { stays: false, job_cards: false, quotes: false, board: false, deliveries: true } }),
  usePendingRequests: () => ok(data.requests),
  useOnlinePayments: () => ok(data.payments),
  useCashPosition: () => ok({ overdue_count: 0, total_overdue: 0 }),
  useRecentInvoices: () => ok({ items: [], status_counts: { all: 3, pending: 0, awaiting_confirmation: 0, paid: 3 } }),
  useApprovedQuotes: idle,
  useReadyJobs: idle,
  useStaysToday: idle,
  useBoard: idle,
  useSettlement: () => ok({ totals: { to_hand_over: "0" } }),
  useStoreStatus: () => ok(data.store),
  useStoreWeek: idle,
}));

function setup(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  vi.mocked(issueDraftInvoice).mockReset();
  data.requests = { items: [], total: 0 };
  data.store = { enabled: false, slug: null, link: null };
  data.payments = { enabled: false };
});

describe("niche shortcut", () => {
  it.each([
    ["retail", "Log an order", "/dashboard/storefront/orders"],
    ["fashion", "Log an order", "/dashboard/storefront/orders"],
    ["auto_repair", "New job card", "/dashboard/jobs/new"],
    ["stays", "Log a stay", "/dashboard/stays"],
    ["hotel", "Front desk", "/dashboard/stays/front-desk"],
    ["beauty", "Today's bookings", "/dashboard/storefront/orders"],
  ])("%s → %s", (niche, label, href) => {
    expect(nicheShortcut({ business_niche: niche as never })).toMatchObject({ label, href });
  });

  it("follows the menu when the owner hides the niche tool", () => {
    expect(nicheShortcut({ business_niche: "auto_repair", menu_tools: { job_cards: false, quotes: false } })?.label)
      .not.toBe("New job card");
    expect(nicheShortcut({ business_niche: "food", menu_tools: { board: false, deliveries: false } })).toBeNull();
  });
});

describe("Needs you now", () => {
  it("collapses to one calm line when nothing is waiting", () => {
    setup(<SellerWorklist />);
    expect(screen.getByText(/You're all caught up/)).toBeVisible();
    expect(screen.queryByRole("heading", { name: /Needs you now/ })).not.toBeInTheDocument();
  });

  it("sends a store request's free draft invoice in one tap", async () => {
    data.requests = {
      total: 1,
      items: [{
        id: 7, customer_name: "Bola", amount: "5000", created_at: "2025-01-01", lines: [], source: "store",
        customer_phone: null, customer_email: null,
        draft_invoice: { amount: "5000", lines: [], fee_kobo: 15000 },
      }],
    };
    vi.mocked(issueDraftInvoice).mockResolvedValue({} as never);
    setup(<SellerWorklist />);
    expect(screen.getByRole("heading", { name: /Needs you now/ })).toBeVisible();
    expect(screen.getByText(/Draft is free\. ₦150 SuoOps fee/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Send invoice" }));
    await waitFor(() => expect(issueDraftInvoice).toHaveBeenCalledWith(7, 15000));
    expect(await screen.findByText("Sent")).toBeVisible();
  });

  it("sends buyers to review instead when online checkout is on", () => {
    data.payments = { enabled: true };
    data.requests = {
      total: 1,
      items: [{ id: 8, customer_name: "Ife", amount: "100", created_at: "", lines: [], source: "store",
        customer_phone: null, customer_email: null, draft_invoice: { amount: "100", lines: [], fee_kobo: 100 } }],
    };
    setup(<SellerWorklist />);
    expect(screen.queryByRole("button", { name: "Send invoice" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Review" })).toHaveAttribute("href", "/dashboard/storefront/orders");
  });
});

describe("Store card", () => {
  it("becomes the setup CTA when the store is not enabled", () => {
    setup(<StoreCard />);
    expect(screen.getByRole("heading", { name: "Get your store link" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Set up your store" })).toHaveAttribute("href", "/dashboard/storefront");
    expect(screen.queryByRole("link", { name: /Share on WhatsApp/ })).not.toBeInTheDocument();
  });

  it("shows the live link with copy and WhatsApp share", () => {
    data.store = { enabled: true, slug: "ada", link: "https://suoops.com/store/ada" };
    setup(<StoreCard />);
    expect(screen.getByText("Live")).toBeVisible();
    expect(screen.getByText("suoops.com/store/ada")).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Share on WhatsApp/ }).getAttribute("href"))
      .toContain(encodeURIComponent("https://suoops.com/store/ada"));
  });
});
