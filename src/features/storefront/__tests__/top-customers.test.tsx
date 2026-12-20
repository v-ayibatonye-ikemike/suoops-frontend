import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { TopCustomers } from "../top-customers";

const drawer = vi.hoisted(() => ({ openDraft: vi.fn() }));
vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn() } }));
vi.mock("@/features/dashboard/new-invoice-provider", () => ({ useNewInvoiceDrawer: () => drawer }));

it("invites top buyers back with a new invoice or the store link", async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: {
    days: 90, store_link: "https://suoops.com/store/ada",
    customers: [{ name: "Ngozi", phone: "+2348012345678", email: null, orders: 3, total: "54000.00", last_paid_at: null }],
  } });
  render(<QueryClientProvider client={new QueryClient()}><TopCustomers /></QueryClientProvider>);
  expect(await screen.findByText("Ngozi · ₦54,000")).toBeVisible();
  expect(screen.getByText("3 paid orders")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "New invoice" }));
  expect(drawer.openDraft).toHaveBeenCalledWith(expect.objectContaining({ customer_name: "Ngozi", customer_phone: "+2348012345678", lines: [] }));
  const whatsapp = new URL(screen.getByRole("link", { name: "Send store link on WhatsApp" }).getAttribute("href")!);
  expect(whatsapp.pathname).toBe("/2348012345678");
  expect(whatsapp.searchParams.get("text")).toContain("https://suoops.com/store/ada");
});
