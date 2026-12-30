import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ReferPage from "../page";

const summary = {
  code: "AMAKA-SHOP",
  link: "https://suoops.com/join/AMAKA-SHOP",
  is_influencer: false,
  credit_per_referral_naira: 250,
  monthly_cap: 20,
  credits_this_month: 1,
  credits_earned_naira: 250,
  referrals: [
    { id: 1, business_name: "Tunde", joined_at: "2026-01-05T10:00:00+00:00", status: "first_paid_invoice", credit_naira: 250 },
    { id: 2, business_name: "Ngozi", joined_at: "2026-01-06T10:00:00+00:00", status: "joined", credit_naira: 0 },
  ],
};

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(async () => ({ data: summary })) } }));

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={client}><ReferPage /></QueryClientProvider>);
}

describe("Refer a business page", () => {
  it("shows the share link, a prefilled WhatsApp share and referred businesses", async () => {
    setup();

    expect(await screen.findByText(summary.link)).toBeVisible();
    expect(screen.getByRole("button", { name: "Copy link" })).toBeEnabled();

    const whatsapp = screen.getByRole("link", { name: /share on whatsapp/i });
    const href = whatsapp.getAttribute("href") ?? "";
    expect(href.startsWith("https://wa.me/?text=")).toBe(true);
    const text = decodeURIComponent(href.slice("https://wa.me/?text=".length));
    expect(text).toContain(summary.link);
    expect(text).toContain("₦250");
    expect(text).toContain("first paid invoice");

    expect(screen.getByText("Tunde")).toBeVisible();
    expect(screen.getByText("First paid invoice")).toBeVisible();
    expect(screen.getByText("Ngozi")).toBeVisible();
    expect(screen.getByText("Joined")).toBeVisible();
    expect(screen.getByText("+₦250 credit")).toBeVisible();
  });
});
