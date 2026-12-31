import { describe, expect, it } from "vitest";

import { funnelRows, percent, sourceRows } from "../funnel-math";

describe("funnel math", () => {
  it("computes share of signups and step conversion", () => {
    const rows = funnelRows([
      { key: "signed_up", label: "Signed up", count: 200 },
      { key: "verified", label: "Verified", count: 150 },
      { key: "niche_chosen", label: "Niche", count: 75 },
      { key: "first_paid", label: "Paid", count: 0 },
    ]);
    expect(rows.map((r) => r.pctOfSignedUp)).toEqual([100, 75, 38, 0]);
    expect(rows.map((r) => r.stepConversion)).toEqual([null, 75, 50, 0]);
  });

  it("is safe with zero signups", () => {
    expect(percent(5, 0)).toBe(0);
    const rows = funnelRows([
      { key: "signed_up", label: "Signed up", count: 0 },
      { key: "verified", label: "Verified", count: 0 },
    ]);
    expect(rows[1]).toMatchObject({ pctOfSignedUp: 0, stepConversion: 0 });
  });

  it("ranks sources by signups with paid %", () => {
    const rows = sourceRows([
      { source: "tiktok", signed_up: 10, first_invoice: 4, first_paid: 1 },
      { source: "google", signed_up: 30, first_invoice: 12, first_paid: 9 },
    ]);
    expect(rows.map((r) => [r.source, r.paidPct])).toEqual([["google", 30], ["tiktok", 10]]);
  });
});
