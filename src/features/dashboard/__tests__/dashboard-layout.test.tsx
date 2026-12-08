import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import DashboardPage from "../../../../app/(dashboard)/dashboard/page";

vi.mock("../bank-details-required-gate", () => ({
  BankDetailsRequiredGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../new-user-onboarding", () => ({
  NewUserOnboarding: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../new-invoice-provider", () => ({ useNewInvoiceDrawer: () => ({ open: vi.fn() }) }));
vi.mock("../whatsapp-quick-create", () => ({ WhatsAppQuickCreate: () => null }));
vi.mock("../cash-position-card", () => ({ CashPositionCard: () => <section aria-label="Money snapshot" /> }));
vi.mock("../dashboard-nudges", () => ({ DashboardNudges: () => <section aria-label="Operational alerts" /> }));
vi.mock("../activation-journey", () => ({ ActivationJourney: () => <section aria-label="Account setup" /> }));
vi.mock("../commerce-copilot", () => ({ CommerceCopilot: () => <h2>Business briefing</h2> }));
vi.mock("../professionalism-score-card", () => ({ ProfessionalismScoreCard: () => <h2>Account health</h2> }));
vi.mock("../feature-discovery-tips", () => ({ FeatureDiscoveryTips: () => <p>Product tips</p> }));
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
  expect(invoices.compareDocumentPosition(screen.getByText("Business insights & account health"))
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByText("Business briefing")).not.toBeInTheDocument();
  expect(screen.queryByText("Product tips")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveClass("text-brand-text");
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
  expect(screen.getByText("Product tips")).toBeVisible();
  fireEvent.click(summary);
  await waitFor(() => expect(screen.queryByText("Business briefing")).not.toBeInTheDocument());
  client.clear();
});
