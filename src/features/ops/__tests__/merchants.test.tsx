import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { MerchantStatement } from "../merchants";
import type { Merchant, Statement } from "../types";

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
vi.mock("@/api/client", () => ({ apiClient: { get: (...a: unknown[]) => get(...a), post: (...a: unknown[]) => post(...a),
  patch: (...a: unknown[]) => patch(...a) } }));
vi.mock("@/features/settings/use-team-role", () => ({ useTeamRole: () => ({ isAdmin: true }) }));

const merchant: Merchant = { id: 12, customer_id: 3, name: "Ada Fabrics", phone: "08031112222", email: null,
  pickup_address: null, default_fee: "2000.00", auto_invoice: false };
const statement: Statement = {
  merchant, start: "2026-01-01", end: "2026-01-05",
  items: [
    { request_id: 1, date: "2026-01-02", receiver: "Kemi", receiver_phone: null, address: "Yaba", status: "Delivered",
      delivered: true, rider_name: null, cod_amount: "15000.00", collected: "15000.00", method: "cash", fee: "2500.00",
      fee_charged: "2500.00", fee_invoice_id: null },
    { request_id: 2, date: "2026-01-03", receiver: "Tolu", receiver_phone: null, address: "Ikeja", status: "Delivered",
      delivered: true, rider_name: null, cod_amount: null, collected: null, method: null, fee: "0.00",
      fee_charged: "0.00", fee_invoice_id: "INV-1" },
  ],
  totals: { deliveries: 2, delivered: 2, cod_expected: "15000.00", cod_collected: "15000.00", fees: "2500.00",
    net_to_remit: "12500.00", fees_not_invoiced: "2500.00", deliveries_not_invoiced: 1, invoice_fee: "50.00" },
};

function renderStatement() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MerchantStatement merchantId={12} /></QueryClientProvider>);
}

beforeEach(() => {
  get.mockReset().mockImplementation((url: string) => Promise.resolve({ data: url === "/ops/merchants"
    ? { merchants: [merchant], invoice_fee_from: "50.00" } : statement }));
  post.mockReset().mockResolvedValue({ data: { invoice_id: "INV-7", amount: "2500.00", deliveries: 1, remaining: 0,
    period: "02 Jan 2026", pay_url: "", sent_to: ["WhatsApp"], suoops_fee: "50.00" } });
  patch.mockReset().mockResolvedValue({ data: { ...merchant, auto_invoice: true } });
});

it("invoices the merchant's unbilled jobs and shows the SuoOps fee first", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  renderStatement();
  expect(await screen.findByText("Not invoiced yet")).toBeVisible();
  expect(screen.getByText("Invoiced (INV-1)")).toBeVisible();
  expect(screen.getByText(/SuoOps invoice fee: ₦50/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Invoice merchant" }));
  expect(confirm.mock.calls[0][0]).toMatch(/normal SuoOps invoice fee applies \(₦50/);
  await waitFor(() => expect(post).toHaveBeenCalledWith("/ops/merchants/12/invoice", expect.objectContaining({ end: expect.any(String) })));
  expect(await screen.findByText(/Invoice INV-7 for ₦2,500.* sent by WhatsApp/)).toBeVisible();
  confirm.mockRestore();
});

it("turns on the weekly invoice with the fee spelled out", async () => {
  renderStatement();
  const toggle = await screen.findByRole("checkbox", { name: /every Monday morning/ });
  await waitFor(() => expect(toggle.closest("label")).toHaveTextContent(
    /pays the usual fee \(from ₦50\).*Free deliveries go on it too\. Cancelling an invoice doesn't refund the fee/));
  fireEvent.click(toggle);
  await waitFor(() => expect(patch).toHaveBeenCalledWith("/ops/merchants/12", { auto_invoice: true }));
});
