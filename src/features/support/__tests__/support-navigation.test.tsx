import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { PhoneRequiredGate } from "@/features/dashboard/phone-required-gate";

const navigation = vi.hoisted(() => ({ pathname: "/dashboard/invoices" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));
vi.mock("@/features/auth/use-auth-session", () => ({ useLogout: () => vi.fn() }));
vi.mock("@/features/dashboard/new-invoice-provider", () => ({
  useNewInvoiceDrawer: () => ({ open: vi.fn() }),
}));
vi.mock("@/features/dashboard/whatsapp-quick-create", () => ({
  WhatsAppQuickCreate: () => null,
}));

afterEach(cleanup);
beforeEach(() => { navigation.pathname = "/dashboard/invoices"; });

it("keeps help visible outside the account menu on desktop and mobile", () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["currentUser"], { name: "Test business" });
  render(<QueryClientProvider client={client}><DashboardNav /></QueryClientProvider>);
  const logo = screen.getByRole("img", { name: "SuoOps" });
  expect(logo.getAttribute("src")).toContain("icon.png");
  expect(logo.closest("a")).toHaveAttribute("href", "/dashboard");
  const help = screen.getByRole("link", { name: "Help & tickets" });
  expect(help).toHaveAttribute("href", "/dashboard/support");
  expect(help.closest('[role="menu"]')).toBeNull();
  for (let element: Element | null = help; element; element = element.parentElement) {
    expect(element.classList.contains("hidden")).toBe(false);
    expect(element.getAttribute("aria-hidden")).not.toBe("true");
  }
  client.clear();
});

it.each([null, "+2348012345678"])("keeps support accessible with an unverified phone (%s)", (phone) => {
  navigation.pathname = "/dashboard/support";
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "Test business", phone, phone_verified: false });
  render(<QueryClientProvider client={client}><PhoneRequiredGate>Support workspace</PhoneRequiredGate></QueryClientProvider>);
  expect(screen.getByText("Support workspace")).toBeInTheDocument();
  client.clear();
});

it("preserves the phone verification gate for business operations", () => {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "Test business", phone: null, phone_verified: false });
  render(<QueryClientProvider client={client}><PhoneRequiredGate>Business operations</PhoneRequiredGate></QueryClientProvider>);
  expect(screen.queryByText("Business operations")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: /connect your whatsapp/i })).toBeInTheDocument();
  client.clear();
});

it("keeps secondary destinations in More and closes it with Escape", async () => {
  const client = new QueryClient();
  client.setQueryData(["currentUser"], { name: "Test business", is_influencer: false });
  render(<QueryClientProvider client={client}><DashboardNav /></QueryClientProvider>);
  const more = screen.getByText("More").closest("details");
  expect(more).not.toHaveAttribute("open");
  fireEvent.click(screen.getByText("More"));
  await waitFor(() => expect(more).toHaveAttribute("open"));
  expect(screen.getByRole("link", { name: "Insights" })).toHaveAttribute("href", "/dashboard/analytics");
  expect(screen.getByRole("link", { name: "Expenses" })).toHaveAttribute("href", "/dashboard/expenses");
  expect(screen.getByRole("link", { name: "Tax" })).toHaveAttribute("href", "/dashboard/tax");
  expect(screen.queryByRole("link", { name: "Earnings" })).not.toBeInTheDocument();
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(more).not.toHaveAttribute("open"));
  client.clear();
});
