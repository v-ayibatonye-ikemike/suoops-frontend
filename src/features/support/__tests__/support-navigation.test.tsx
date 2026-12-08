import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard/invoices" }));
vi.mock("@/features/auth/use-auth-session", () => ({ useLogout: () => vi.fn() }));
vi.mock("@/features/dashboard/new-invoice-provider", () => ({
  useNewInvoiceDrawer: () => ({ open: vi.fn() }),
}));
vi.mock("@/features/dashboard/whatsapp-quick-create", () => ({
  WhatsAppQuickCreate: () => null,
}));

afterEach(cleanup);

it("keeps help visible outside the account menu on desktop and mobile", () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["currentUser"], { name: "Test business" });
  render(<QueryClientProvider client={client}><DashboardNav /></QueryClientProvider>);
  const help = screen.getByRole("link", { name: "Help & tickets" });
  expect(help).toHaveAttribute("href", "/dashboard/support");
  expect(help.closest('[role="menu"]')).toBeNull();
  for (let element: Element | null = help; element; element = element.parentElement) {
    expect(element.classList.contains("hidden")).toBe(false);
    expect(element.getAttribute("aria-hidden")).not.toBe("true");
  }
  client.clear();
});
