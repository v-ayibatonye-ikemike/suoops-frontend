import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { MobileTabBar } from "@/components/dashboard/mobile-tab-bar";
import { featureUsageKey } from "@/features/next-steps/use-feature-usage";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
vi.mock("@/features/auth/use-auth-session", () => ({ useLogout: () => vi.fn() }));
vi.mock("@/features/dashboard/new-invoice-provider", () => ({ useNewInvoiceDrawer: () => ({ open: vi.fn() }) }));
vi.mock("@/features/dashboard/whatsapp-quick-create", () => ({ WhatsAppQuickCreate: () => null }));

afterEach(cleanup);

const TOOL_LINKS = ["Stays", "Production board", "Deliveries & cash", "Job cards", "Quotes"];

function renderNav(ui: React.ReactNode, usage: Record<string, unknown>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["currentUser"], { name: "Test business", is_influencer: false });
  client.setQueryData(featureUsageKey, { storefront_orders_count: 12, ...usage });
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const toolLinks = () => TOOL_LINKS.filter((name) => screen.queryByRole("link", { name: new RegExp(`^${name}`) }));

describe("menu follows the business type", () => {
  it("shows an online shop only deliveries in the mobile More sheet", () => {
    renderNav(<MobileTabBar />, { business_niche: "retail" });
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(toolLinks()).toEqual(["Deliveries & cash"]);
    fireEvent.click(screen.getByRole("button", { name: "Create invoice or receipt" }));
    expect(screen.queryByRole("link", { name: /New job card/ })).not.toBeInTheDocument();
  });

  it("gives a mechanic job cards and quotes, with the New job card shortcut", () => {
    renderNav(<MobileTabBar />, { business_niche: "auto_repair" });
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(toolLinks().sort()).toEqual(["Job cards", "Quotes"]);
    fireEvent.click(screen.getByRole("button", { name: "Create invoice or receipt" }));
    expect(screen.getByRole("link", { name: /New job card/ })).toHaveAttribute("href", "/dashboard/jobs/new");
  });

  it("keeps tools in use and the owner's own choices on desktop", () => {
    renderNav(<DashboardNav />, { business_niche: "beauty", has_quotes: true, menu_tools: { board: true } });
    expect(toolLinks().sort()).toEqual(["Production board", "Quotes"]);
  });
});
