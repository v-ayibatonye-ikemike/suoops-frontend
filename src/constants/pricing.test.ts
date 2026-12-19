import { describe, expect, it } from "vitest";

import { FEE_EXPLAINER, manualInvoiceFee, onlineInvoiceFeeKobo, storefrontFee } from "./pricing";

describe("manual invoice fees", () => {
  it.each([
    [14, 200, 1000, 2000],
    [15, 100, 750, 1500],
    [29, 100, 750, 1500],
    [30, 50, 600, 1200],
    [45, 50, 450, 900],
    [60, 50, 300, 600],
    [75, 50, 150, 300],
    [89, 50, 150, 300],
    [90, 50, 50, 50],
  ])("prices new invoices after %i payments", (paid, manual, online, high) => {
    expect(manualInvoiceFee(200_000, paid)).toBe(manual);
    expect(onlineInvoiceFeeKobo(99_999_999, paid)).toBe(online * 100);
    expect(onlineInvoiceFeeKobo(100_000_000, paid)).toBe(high * 100);
    expect(onlineInvoiceFeeKobo(5_000_000, paid)).toBe(Math.max(5_000, online * 50));
    expect(onlineInvoiceFeeKobo(10_000, paid)).toBe(5_000);
  });

  it("rounds discounted fees at a half kobo", () => {
    expect(manualInvoiceFee(50_005, 15)).toBe(50.01);
    expect(onlineInvoiceFeeKobo(1_000_200, 15)).toBe(7502);
  });

  it.each([
    [100, 50],
    [10_000, 50],
    [25_002.49, 50],
    [25_002.50, 50.01],
    [30_002.50, 60.01],
    [58_500, 117],
    [99_997.49, 199.99],
    [99_997.50, 200],
    [100_000, 200],
    [1_000_000, 200],
    [10_000_000, 200],
  ])("charges %s naira with a fee of %s", (amount, expected) => {
    expect(manualInvoiceFee(amount)).toBe(expected);
  });

  it("explains the flat manual cap without changing online caps", () => {
    expect(FEE_EXPLAINER).toContain("minimum ₦50; capped at ₦200");
    expect(FEE_EXPLAINER).toContain("₦1,000 below ₦1 million and ₦2,000 from ₦1 million");
    expect(FEE_EXPLAINER).not.toContain("uncapped");
  });

  it.each([
    [1000, 50],
    [1500, 50],
    [1667, 50.01],
    [500_000, 2000],
    [500_000.01, 2000],
    [999_999.99, 2000],
    [1_000_000, 4000],
    [1_000_000.01, 6000],
    [1_140_000, 6000],
  ])("calculates storefront pricing for %s", (amount, expected) => {
    expect(storefrontFee(amount)).toBe(expected);
  });

  it.each([[10000, 5000], [150000, 5000], [500000, 5000], [500050, 5001], [99999999, 100000], [100000000, 200000], [100000001, 200000]])(
    "caps online fees at %i kobo principal", (gross, fee) => expect(onlineInvoiceFeeKobo(gross)).toBe(fee),
  );
});
