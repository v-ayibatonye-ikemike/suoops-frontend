import { describe, expect, it } from "vitest";

import { cleanLines, contactPayload, depositError, feeText, handoverBlocked, identifierRows, jobShareText, quoteTotals, sortNextStatuses, whatsappShareUrl } from "../logic";
import { promoteJobCards, showNewJobShortcut, withJobCardsAt } from "../nav";
import type { QuoteLine } from "../types";

const line = (patch: Partial<QuoteLine>): QuoteLine => ({
  description: "x", kind: "parts", quantity: 1, unit_price: "0", customer_supplied: false, ...patch,
});

describe("quote maths", () => {
  it("adds parts, labour and other, ignoring customer-supplied parts", () => {
    const totals = quoteTotals([
      line({ unit_price: "12,500.50", quantity: 2 }),
      line({ kind: "labour", unit_price: "8000" }),
      line({ kind: "other", unit_price: "0.1", quantity: 3 }),
      line({ unit_price: "99999", customer_supplied: true }),
    ]);
    expect(totals).toEqual({ parts: 25001, labour: 8000, other: 0.3, total: 33001.3 });
  });

  it("cleans lines before sending", () => {
    expect(cleanLines([
      line({ description: "  ", unit_price: "500" }),
      line({ description: " Pads ", unit_price: "1,200", quantity: 2.7 }),
      line({ description: "Own tyre", unit_price: "40000", customer_supplied: true, quantity: 5000 }),
    ])).toEqual([
      { description: "Pads", kind: "parts", quantity: 2, unit_price: "1200", customer_supplied: false },
      { description: "Own tyre", kind: "parts", quantity: 999, unit_price: "0", customer_supplied: true },
    ]);
  });

  it("checks the deposit leaves a balance", () => {
    expect(depositError("", 5000)).toBeNull();
    expect(depositError("50", 5000)).toMatch(/at least ₦100/);
    expect(depositError("4,950", 5000)).toMatch(/balance/);
    expect(depositError("2,000", 5000)).toBeNull();
  });
});

describe("job helpers", () => {
  it("orders status buttons forward first, then back, then cancel", () => {
    expect(sortNextStatuses("diagnosing", ["cancelled", "received", "ready", "awaiting_approval", "in_progress"]))
      .toEqual(["awaiting_approval", "in_progress", "ready", "received", "cancelled"]);
    expect(sortNextStatuses("ready", ["collected", "in_progress"])).toEqual(["collected", "in_progress"]);
  });

  it("keeps typed identifiers when switching item type", () => {
    const rows = identifierRows("vehicle", [{ name: "IMEI", value: "" }, { name: "Plate number", value: "ABC123" }]);
    expect(rows).toEqual([
      { name: "Plate number", value: "ABC123" },
      { name: "Mileage", value: "" },
      { name: "VIN / chassis", value: "" },
    ]);
  });

  it("builds WhatsApp links to Nigerian numbers", () => {
    const text = jobShareText("Ada Obi", "JC-7", "iPhone 12", "https://suoops.com/job/t");
    expect(text).toBe("Hello Ada, we have your iPhone 12 (job JC-7). Follow its progress here: https://suoops.com/job/t");
    expect(whatsappShareUrl("hi there", "0803 123 4567")).toBe("https://wa.me/2348031234567?text=hi%20there");
    expect(whatsappShareUrl("hi", null)).toBe("https://wa.me/?text=hi");
  });
});

describe("job cards nav", () => {
  const items = [{ href: "/dashboard" }, { href: "/dashboard/invoices" }, { href: "/dashboard/jobs" }];

  it("promotes job cards for repair niches or existing users only", () => {
    expect(promoteJobCards({ business_niche: "auto_repair", has_job_cards: false })).toBe(true);
    expect(promoteJobCards({ business_niche: "laundry", has_job_cards: false })).toBe(false);
    expect(promoteJobCards({ business_niche: "food", has_job_cards: true })).toBe(true);
    expect(showNewJobShortcut({ business_niche: "laundry", has_job_cards: false })).toBe(true);
    expect(showNewJobShortcut({ business_niche: "food", has_job_cards: false })).toBe(false);
  });

  it("moves the entry only when promoted", () => {
    expect(withJobCardsAt(items, false, 1).map((i) => i.href)).toEqual(["/dashboard", "/dashboard/invoices", "/dashboard/jobs"]);
    expect(withJobCardsAt(items, true, 1).map((i) => i.href)).toEqual(["/dashboard", "/dashboard/jobs", "/dashboard/invoices"]);
  });
});

describe("invoice before handover", () => {
  it("locks Ready and Collected until the job has an invoice", () => {
    expect(handoverBlocked({ invoice: null, next_statuses: ["ready", "cancelled"] })).toBe(true);
    expect(handoverBlocked({ invoice: null, next_statuses: ["in_progress", "cancelled"] })).toBe(false);
    expect(handoverBlocked({ invoice: { invoice_id: "INV-1" }, next_statuses: ["collected"] })).toBe(false);
  });

  it("sends only the contact fields the seller typed", () => {
    expect(contactPayload("  ", " a@b.co ")).toEqual({ customer_email: "a@b.co" });
    expect(contactPayload("0803", "")).toEqual({ customer_phone: "0803" });
  });

  it("tells the seller the fee applies to every invoice and is never refunded", () => {
    const text = feeText({ naira: "50", paid_from: "wallet" });
    expect(text).toContain("₦50");
    expect(text).toContain("wallet");
    expect(text).toContain("not refunded");
    expect(feeText({ naira: "120.5", paid_from: "online_payment" })).toContain("online payment");
  });
});
