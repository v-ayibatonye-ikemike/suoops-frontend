import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { apiClient } from "@/api/client";
import { MatchTransfers } from "../match-transfers";

vi.mock("@/api/client", () => ({ apiClient: { post: vi.fn() } }));

const invoice = (id: string, name: string, balance: string) => ({
  invoice_id: id, display_number: id, payment_reference: "SUO-0001", customer_name: name,
  amount: balance, balance_due: balance, created_at: null,
});
const credit = (index: number, amount: string, text: string, extra: object) => ({
  index, amount, text, match: null, candidates: [], confidence: null, status: "unmatched", ...extra,
});

afterEach(() => { vi.clearAllMocks(); });

it("matches pasted transfers and records exact, chosen and overpaid credits correctly", async () => {
  vi.mocked(apiClient.post).mockImplementation(async (url: string) => url === "/invoices/match-transfers" ? { data: {
    credits: [
      credit(0, "15000.00", "TRF ADA SUO-0001", { status: "matched", confidence: "reference", match: invoice("INV-1", "Ada", "15000.00") }),
      credit(1, "7250.00", "TRF CHIOMA", { status: "matched", confidence: "amount_name", match: invoice("INV-2", "Chioma", "7000.00") }),
      credit(2, "5000.00", "TRF K. EZE", { status: "choose", candidates: [invoice("INV-3", "Bola", "5000.00"), invoice("INV-4", "Tunde", "5000.00")] }),
      credit(3, "999.00", "TRF STRANGER", {}),
    ],
    unpaid: { count: 4, total: "32000.00" },
  } } : { data: {} });
  render(<QueryClientProvider client={new QueryClient()}><MatchTransfers /></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("Bank transfers"), { target: { value: "alerts" } });
  fireEvent.click(screen.getByRole("button", { name: "Match transfers" }));

  expect(await screen.findByRole("link", { name: "4 unpaid invoices · ₦32,000.00 owed" })).toHaveAttribute("href", "/dashboard/invoices?status=pending");
  expect(screen.getByText("No unpaid invoice fits this transfer.")).toBeInTheDocument();
  expect(screen.getByText(/₦250.00 more than the balance/)).toBeInTheDocument();
  const choose = screen.getByRole("button", { name: "Record ₦5,000.00" });
  expect(choose).toBeDisabled();
  fireEvent.click(screen.getByRole("radio", { name: /INV-4/ }));
  fireEvent.click(choose);
  await waitFor(() => expect(apiClient.post).toHaveBeenCalledWith("/invoices/INV-4/payments", { amount: "5000.00", source_text: "TRF K. EZE" }));

  fireEvent.click(screen.getByRole("button", { name: "Record all 2 exact matches" }));
  await waitFor(() => expect(screen.getByText("Recorded on INV-2")).toBeInTheDocument());
  expect(apiClient.post).toHaveBeenCalledWith("/invoices/INV-1/payments", { amount: "15000.00", source_text: "TRF ADA SUO-0001" });
  expect(apiClient.post).toHaveBeenCalledWith("/invoices/INV-2/payments", { amount: "7000.00", source_text: "TRF CHIOMA" });
});
