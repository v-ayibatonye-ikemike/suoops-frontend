import { describe, expect, it } from "vitest";
import { getInvoiceStatusMeta } from "./status-map";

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
