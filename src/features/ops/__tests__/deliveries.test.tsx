import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { DeliveriesList } from "../deliveries";
import type { Delivery } from "../types";

const get = vi.fn();
const put = vi.fn();
const patch = vi.fn();
vi.mock("@/api/client", () => ({ apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a),
  patch: (...a: unknown[]) => patch(...a) } }));
vi.mock("@/features/settings/use-team-role", () => ({ useTeamRole: () => ({ isAdmin: true }) }));

const row = (overrides: Partial<Delivery>): Delivery => ({
  id: 1, customer_name: "Ada", customer_phone: null, delivery_address: "Lekki", needed_by: null, stage: "ready",
  rider_name: "Musa", rider_phone: null, rider_url: "https://x/ride/t", merchant: null, balance_due: null,
  invoice_id: null, invoice_status: null, balance_invoice_fee: null, amount: "19000.00", is_merchant_job: false,
  cod_amount: null, code_required: false, code_locked: false, collected: null, delivery_fee: null, variance: null,
  ...overrides,
});

function renderList(rows: Delivery[]) {
  get.mockImplementation((url: string) => Promise.resolve({ data: url === "/ops/deliveries"
    ? { deliveries: rows } : { at_risk_days: 2, digest_enabled: true, delivery_code_default: false } }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><DeliveriesList /></QueryClientProvider>);
}

beforeEach(() => {
  get.mockReset();
  put.mockReset().mockResolvedValue({ data: { cod_amount: "14000.00", code_sent_via: null,
    balance_invoice_sent: "INV-B", balance_invoice_fee: "50.00" } });
  patch.mockReset().mockResolvedValue({ data: {} });
});

it("tells the seller the balance invoice is sent with its SuoOps fee", async () => {
  renderList([row({ balance_invoice_fee: "50.00" })]);
  fireEvent.click(await screen.findByRole("button", { name: "Set cash on delivery" }));
  expect(screen.getByText(/send it to the receiver .* normal SuoOps invoice fee applies \(₦50/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText(/Balance invoice sent to the receiver \(SuoOps fee ₦50/)).toBeVisible();
});

it("confirms the rider's cash on the invoice", async () => {
  renderList([row({ stage: "completed", invoice_id: "INV-1", invoice_status: "awaiting_confirmation", cod_amount: "19000.00",
    collected: { amount: "19000.00", method: "cash", at: "", rider_name: "Musa", recorded_payment: "19000.00" } })]);
  const card = (await screen.findByText(/Rider confirmed the payment/)).closest("article") as HTMLElement;
  fireEvent.click(within(card).getByRole("button", { name: "Confirm payment" }));
  await waitFor(() => expect(patch).toHaveBeenCalledWith("/invoices/INV-1", { status: "paid" }));
});
