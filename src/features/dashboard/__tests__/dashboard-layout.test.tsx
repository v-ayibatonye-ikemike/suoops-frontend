import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import DashboardPage from "../../../../app/(dashboard)/dashboard/page";

const actions = vi.hoisted(() => ({ open: vi.fn(), openQuickSale: vi.fn() }));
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
vi.mock("../seller-worklist", () => ({ SellerWorklist: () => <h2>Stock and shop tasks</h2> }));
vi.mock("../customer-activity", () => ({ CustomerActivity: () => <h2>Customers and repeat sales</h2> }));
vi.mock("../whatsapp-quick-create", () => ({ WhatsAppQuickCreate: () => null }));
vi.mock("../cash-position-card", () => ({ CashPositionCard: () => <section aria-label="Money snapshot" /> }));
vi.mock("../dashboard-nudges", () => ({ DashboardNudges: () => <section aria-label="Operational alerts" /> }));
vi.mock("../activation-journey", () => ({ ActivationJourney: () => <section aria-label="Account setup" /> }));
vi.mock("../commerce-copilot", () => ({ CommerceCopilot: () => <h2>Business briefing</h2> }));
vi.mock("../professionalism-score-card", () => ({ ProfessionalismScoreCard: () => <h2>Account health</h2> }));
vi.mock("@/features/next-steps/next-steps-home-card", () => ({ NextStepsHomeCard: () => <h2>Next steps for your business</h2> }));
vi.mock("@/features/invoices/invoice-status-card", () => ({ InvoiceStatusCard: () => <h2>Invoice status</h2> }));
vi.mock("@/features/invoices/invoice-list-with-detail", () => ({ InvoiceListWithDetail: () => <h2>Your invoices</h2> }));

it("puts money and invoices before optional guidance without losing setup or operational alerts", () => {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "Test business" });
  render(<QueryClientProvider client={client}><DashboardPage /></QueryClientProvider>);
  const snapshot = screen.getByRole("region", { name: "Money snapshot" });
  const alerts = screen.getByRole("region", { name: "Operational alerts" });
  const setup = screen.getByRole("region", { name: "Account setup" });
  expect(snapshot.compareDocumentPosition(alerts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(snapshot.compareDocumentPosition(setup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const invoices = screen.getByRole("heading", { name: "Your invoices" });
  expect(invoices).toBeVisible();
  expect(invoices.compareDocumentPosition(screen.getByText("Stock and shop tasks"))
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(invoices.compareDocumentPosition(screen.getByText("Business insights & account health"))
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByText("Business briefing")).not.toBeInTheDocument();
  expect(invoices.compareDocumentPosition(screen.getByText("Next steps for your business"))
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole("heading", { level: 1 })).toHaveClass("text-brand-text");
  client.clear();
});

it("lets a new seller enter before bank setup and distinguishes paid sales from invoices", () => {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "New seller", bank_name: null, account_number: null, has_invoiced: false });
  render(<QueryClientProvider client={client}><DashboardPage /></QueryClientProvider>);
  expect(screen.getByRole("heading", { name: "Your business today" })).toBeVisible();
  const actionGroup = screen.getByRole("group", { name: "Invoice and sales actions" });
  expect(actionGroup.querySelector("button")).toHaveTextContent("Create an invoice");
  expect(screen.getByRole("link", { name: "Invoice history" })).toHaveAttribute("href", "#invoices");
  expect(document.getElementById("invoices")).toHaveAttribute("tabindex", "-1");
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
