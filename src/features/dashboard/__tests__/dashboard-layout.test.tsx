import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import DashboardPage from "../../../../app/(dashboard)/dashboard/page";

const actions = vi.hoisted(() => ({ open: vi.fn(), openQuickSale: vi.fn() }));
const usage = vi.hoisted(() => ({ current: { invoices_count: 12, business_niche: "retail" } as Record<string, unknown> }));
beforeEach(() => { usage.current = { invoices_count: 12, business_niche: "retail" }; });
vi.mock("../bank-details-required-gate", () => ({
  BankDetailsRequiredGate: () => { throw new Error("Dashboard must not require bank setup"); },
}));
vi.mock("../new-user-onboarding", () => ({
  NewUserOnboarding: () => { throw new Error("Dashboard must not redirect to welcome"); },
}));
vi.mock("../new-invoice-provider", () => ({ useNewInvoiceDrawer: () => actions }));
vi.mock("@/features/settings/use-team-role", () => ({
  useTeamRole: () => ({ loading: false, error: null, isAdmin: true }),
}));
vi.mock("../seller-worklist", () => ({ SellerWorklist: () => <h2>Needs you now</h2> }));
vi.mock("../customer-activity", () => ({ CustomerActivity: () => <h2>Customers and repeat sales</h2> }));
vi.mock("../whatsapp-quick-create", () => ({ WhatsAppQuickCreate: () => null }));
vi.mock("../cash-position-card", () => ({ CashPositionCard: () => <section aria-label="Money snapshot" /> }));
vi.mock("../dashboard-nudges", () => ({ DashboardNudges: () => <section aria-label="Operational alerts" /> }));
vi.mock("../activation-journey", () => ({ ActivationJourney: () => <section aria-label="Account setup" /> }));
vi.mock("../commerce-copilot", () => ({ CommerceCopilot: () => <h2>Business briefing</h2> }));
vi.mock("../professionalism-score-card", () => ({ ProfessionalismScoreCard: () => <h2>Account health</h2> }));
vi.mock("@/features/next-steps/next-steps-home-card", () => ({ NextStepsHomeCard: () => <h2>Next steps for your business</h2> }));
vi.mock("../home/recent-invoices", () => ({ RecentInvoices: () => <h2>Recent invoices</h2> }));
vi.mock("../home/store-card", () => ({ StoreCard: () => <h2>Your store</h2> }));
vi.mock("../home/niche-today", () => ({ NicheToday: () => <h2>Today</h2> }));
vi.mock("@/features/business-niche/niche-confirm-card", () => ({ NicheConfirmCard: () => null }));
vi.mock("@/features/next-steps/use-feature-usage", () => ({ useFeatureUsage: () => ({ data: usage.current }) }));
vi.mock("../home/use-home-data", () => ({ useStoreStatus: () => ({ data: undefined, isLoading: false }) }));

it("orders the home: actions, needs-you-now, money, store, today, recent invoices, then guidance", () => {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "Test business" });
  render(<QueryClientProvider client={client}><DashboardPage /></QueryClientProvider>);
  const order = [
    screen.getByRole("group", { name: "Invoice and sales actions" }),
    screen.getByRole("heading", { name: "Needs you now" }),
    screen.getByRole("region", { name: "Money snapshot" }),
    screen.getByRole("heading", { name: "Your store" }),
    screen.getByRole("heading", { name: "Today" }),
    screen.getByRole("heading", { name: "Recent invoices" }),
    screen.getByText("Next steps for your business"),
    screen.getByText("Business insights & account health"),
  ];
  order.slice(1).forEach((node, i) =>
    expect(order[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
  expect(screen.getByRole("region", { name: "Operational alerts" })).toBeInTheDocument();
  // One money summary: the full invoice list and its duplicate totals card are not on the home page.
  expect(screen.queryByText("Track your payments")).not.toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Account setup" })).not.toBeInTheDocument();
  expect(screen.queryByText("Business briefing")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveClass("text-brand-text");
  client.clear();
});

it("shows the activation journey instead of next steps for a brand-new business", () => {
  usage.current = { invoices_count: 0, business_niche: "retail" };
  const client = new QueryClient();
  render(<QueryClientProvider client={client}><DashboardPage /></QueryClientProvider>);
  expect(screen.getByRole("region", { name: "Account setup" })).toBeInTheDocument();
  expect(screen.queryByText("Next steps for your business")).not.toBeInTheDocument();
  client.clear();
});

it("leads with one money action and keeps quick actions compact", () => {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "New seller", bank_name: null, account_number: null, has_invoiced: false });
  render(<QueryClientProvider client={client}><DashboardPage /></QueryClientProvider>);
  expect(screen.getByRole("heading", { name: "Your business today" })).toBeVisible();
  const actionGroup = screen.getByRole("group", { name: "Invoice and sales actions" });
  expect(actionGroup.querySelector("button")).toHaveTextContent("Create an invoice");
  expect(screen.getByRole("link", { name: "Log an order" })).toHaveAttribute("href", "/dashboard/storefront/orders");
  fireEvent.click(screen.getByRole("button", { name: "Record a paid sale" }));
  expect(actions.openQuickSale).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Create an invoice" }));
  expect(actions.open).toHaveBeenCalledOnce();
  client.clear();
});

it("loads secondary guidance only on request and keeps it available", async () => {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "Test business" });
  render(<QueryClientProvider client={client}><DashboardPage /></QueryClientProvider>);
  const summary = screen.getByText("Business insights & account health");
  fireEvent.click(summary);
  expect(await screen.findByText("Business briefing")).toBeVisible();
  expect(screen.getByText("Account health")).toBeVisible();
  fireEvent.click(summary);
  await waitFor(() => expect(screen.queryByText("Business briefing")).not.toBeInTheDocument());
  client.clear();
});
