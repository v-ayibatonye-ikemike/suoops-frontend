import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiClient } from "@/api/client";
import { trackFirstPaymentReceived } from "@/lib/gtag-events";

import { MilestoneCelebrations, milestoneKey, pendingMilestones, type Milestone } from "../milestone-celebrations";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn() } }));
vi.mock("@/lib/gtag-events", () => ({ trackFirstPaymentReceived: vi.fn() }));
vi.mock("react-hot-toast", () => ({ toast: { success: vi.fn() } }));

const NOW = Date.parse("2026-12-31T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3600_000).toISOString();
const none = () => false;

describe("pendingMilestones", () => {
  it("celebrates only milestones the server dates within the last 72h", () => {
    expect(pendingMilestones({
      first_paid_at: hoursAgo(1), first_invoice_at: hoursAgo(71), first_store_order_at: hoursAgo(73),
    }, none, NOW)).toEqual(["first_payment", "first_invoice"]);
  });

  it("never celebrates on an older API or for missing/invalid timestamps", () => {
    expect(pendingMilestones(undefined, none, NOW)).toEqual([]);
    expect(pendingMilestones({}, none, NOW)).toEqual([]);
    expect(pendingMilestones({ first_paid_at: null, first_invoice_at: "garbage" }, none, NOW)).toEqual([]);
  });

  it("skips milestones already seen on this device", () => {
    const seen = (m: Milestone) => m === "first_invoice";
    expect(pendingMilestones({ first_invoice_at: hoursAgo(1) }, seen, NOW)).toEqual([]);
  });
});

function renderWith(activation: Record<string, unknown>) {
  vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
    if (url === "/users/me") return { data: { id: 42 } };
    if (url === "/users/me/activation-state") return { data: activation };
    return { data: { credit_per_referral_naira: 500 } };
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MilestoneCelebrations /></QueryClientProvider>);
}

describe("MilestoneCelebrations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("shows the first-payment banner and fires the conversion once", async () => {
    renderWith({ paid_invoice_count: 1, first_paid_at: new Date().toISOString() });
    expect(await screen.findByRole("link", { name: /refer a business — you both get ₦500/i }))
      .toHaveAttribute("href", "/dashboard/refer");
    expect(trackFirstPaymentReceived).toHaveBeenCalledExactlyOnceWith(42);
    expect(window.localStorage.getItem(milestoneKey(42, "first_payment"))).not.toBeNull();
  });

  it("stays silent for an existing business on an API without milestone timestamps", async () => {
    renderWith({ paid_invoice_count: 1, invoice_count: 1 });
    await waitFor(() => expect(apiClient.get).toHaveBeenCalledWith("/users/me/activation-state"));
    await new Promise((r) => setTimeout(r, 20));
    expect(trackFirstPaymentReceived).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
