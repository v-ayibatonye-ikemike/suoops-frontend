import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { PartPayments } from "../part-payments";
import type { InvoiceDetail } from "../use-invoice-detail";

vi.mock("@/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const base = {
  invoice_id: "INV-7", amount: "15000", status: "pending", amount_paid: "0", balance_due: "15000",
} as unknown as InvoiceDetail;

function mount(invoice: InvoiceDetail) {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PartPayments invoice={invoice} />
  </QueryClientProvider>);
}

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); });

it("records part of the money and limits entries to the balance", async () => {
  vi.mocked(apiClient.post).mockResolvedValue({ data: { ...base, amount_paid: "5000", balance_due: "10000" } });
  mount(base);
  expect(screen.getByRole("button", { name: "Record full balance" })).toBeEnabled();
  const amount = screen.getByLabelText("Amount received (₦)");
  fireEvent.change(amount, { target: { value: "15000.01" } });
  expect(screen.getByRole("alert")).toHaveTextContent("Enter an amount up to ₦15,000.00");
  expect(screen.getByRole("button", { name: "Record payment" })).toBeDisabled();
  fireEvent.change(amount, { target: { value: "5000" } });
  fireEvent.change(screen.getByLabelText("Note"), { target: { value: "First transfer" } });
  fireEvent.click(screen.getByRole("button", { name: "Record payment" }));
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/invoices/INV-7/payments", {
    amount: "5000.00", note: "First transfer",
  }));
});

it("shows the balance and history, and removes a mistaken payment", async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: [
    { id: 3, amount: "5000", note: "First transfer", matched: false, created_at: "2026-12-20T09:00:00Z" },
  ] });
  vi.mocked(apiClient.delete).mockResolvedValue({ data: base });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  mount({ ...base, amount_paid: "5000", balance_due: "10000" } as InvoiceDetail);
  expect(screen.getByText(/Paid so far/)).toHaveTextContent("Paid so far ₦5,000.00 · Balance due ₦10,000.00");
  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  await waitFor(() => expect(apiClient.delete).toHaveBeenCalledWith("/invoices/INV-7/payments/3"));
});

it("shows history only once an invoice is paid", async () => {
  vi.mocked(apiClient.get).mockResolvedValue({ data: [] });
  mount({ ...base, status: "paid", amount_paid: "15000", balance_due: "0" } as InvoiceDetail);
  expect(screen.queryByLabelText("Amount received (₦)")).toBeNull();
  expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
});
