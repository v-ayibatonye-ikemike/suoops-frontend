import { describe, expect, it } from "vitest";

import { FEE_EXPLAINER, manualInvoiceFee, storefrontFee } from "./pricing";

describe("manual invoice fee caps", () => {
  it.each([
    [1, 100],
    [20_000, 100],
    [58_500, 292.5],
    [79_999.99, 400],
    [100_000, 400],
    [499_999.99, 400],
    [500_000, 500],
    [500_000.01, 500],
    [1_140_000, 500],
    [4_999_999.99, 500],
    [5_000_000, 1000],
    [5_000_000.01, 1000],
    [9_999_999.99, 1000],
    [10_000_000, 2000],
    [10_000_000.01, 2000],
    [1_000_000_000, 2000],
  ])("charges %s naira with a fee of %s", (amount, expected) => {
    expect(manualInvoiceFee(amount)).toBe(expected);
  });

  it("explains each inclusive cap without advertising uncapped fees", () => {
    expect(FEE_EXPLAINER).toContain("₦500 from ₦500,000");
    expect(FEE_EXPLAINER).toContain("₦1,000 from ₦5,000,000");
    expect(FEE_EXPLAINER).toContain("₦2,000 from ₦10,000,000");
    expect(FEE_EXPLAINER).not.toContain("uncapped");
  });

  it.each([
    [1000, 30],
    [500_000, 2000],
    [500_000.01, 4000],
    [1_140_000, 6000],
  ])("preserves storefront pricing for %s", (amount, expected) => {
    expect(storefrontFee(amount)).toBe(expected);
  });
});
