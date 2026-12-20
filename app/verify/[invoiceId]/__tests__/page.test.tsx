import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import VerifyInvoicePage from "../page";

const base = {
  invoice_id: "INV-1", status: "paid", amount: "5000", customer_name: "B***r", business_name: "Shop",
  verification_code: "SUP-ABCD-EFGH", items: [], fulfilment_status: null, fulfilment_label: null,
  created_at: "2026-12-01T10:00:00Z", verified_at: "2026-12-02T10:00:00Z", authentic: true,
};

afterEach(() => vi.unstubAllGlobals());

async function show(extra: object) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ...base, ...extra })));
  render(await VerifyInvoicePage({ params: Promise.resolve({ invoiceId: "INV-1" }) }));
}

it("warns that a business-recorded payment was not processed by SuoOps", async () => {
  await show({
    payment_confirmation: "business",
    payment_confirmation_label: "Payment recorded by the business. SuoOps did not process this payment.",
  });
  expect(screen.getByRole("note")).toHaveTextContent(/did not process.*Confirm the money in your own bank/);
  expect(screen.getByText(/This document is genuine/)).toBeVisible();
});

it("confirms provider-verified payments without the bank warning", async () => {
  await show({ payment_confirmation: "suoops", payment_confirmation_label: "Payment confirmed by SuoOps" });
  expect(screen.getByRole("note")).toHaveTextContent("Payment confirmed by SuoOps");
  expect(screen.queryByText(/Confirm the money/)).toBeNull();
});
