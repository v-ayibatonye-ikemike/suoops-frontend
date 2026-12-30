import { describe, expect, it } from "vitest";
import { getInvoicePaymentMode, getInvoiceStatusMeta } from "./status-map";

describe("Separate bookkeeping and review labels", () => {
  it.each(["pending", "rejected"])("preserves paid bookkeeping for a %s review", (review) => {
    expect(getInvoiceStatusMeta({ status: "paid", payment_review_status: review }).label).toMatch(/^Paid -/);
  });
  it("shows paid once platform review is approved", () => {
    expect(getInvoiceStatusMeta({ status: "paid", payment_review_status: "approved" }).label).toBe("Paid");
  });
  it("preserves unpaid invoice labels", () => {
    expect(getInvoiceStatusMeta({ status: "pending" }).label).toBe("Awaiting bank transfer");
  });
});

describe("Online checkout invoices", () => {
  it("labels unpaid online invoices as awaiting online payment", () => {
    expect(getInvoiceStatusMeta({ status: "pending", online_fee_kobo: 5000 }).label).toBe("Awaiting online payment");
    expect(getInvoiceStatusMeta({ status: "pending", channel: "storefront" }).label).toBe("Awaiting online payment");
  });
  it("trusts the server payment mode over the fee heuristic", () => {
    expect(getInvoicePaymentMode({ payment_mode: "manual", online_fee_kobo: 5000 })).toBe("manual");
    expect(getInvoicePaymentMode({ payment_mode: "online" })).toBe("online");
    expect(getInvoicePaymentMode({ currency: "USDT" })).toBe("usdt");
  });
});
