import { describe, expect, it } from "vitest";

import { pendingMilestones, type Milestone } from "../milestone-celebrations";

const none = () => false;

describe("pendingMilestones", () => {
  it("celebrates each first exactly at count 1", () => {
    expect(pendingMilestones({ invoiceCount: 1, storeOrderCount: 1, paidCount: 1 }, none))
      .toEqual(["first_payment", "first_invoice", "first_store_order"]);
  });

  it("never celebrates for businesses already past the milestone", () => {
    expect(pendingMilestones({ invoiceCount: 12, storeOrderCount: 3, paidCount: 4 }, none)).toEqual([]);
    expect(pendingMilestones({}, none)).toEqual([]);
  });

  it("skips milestones already seen on this device", () => {
    const seen = (m: Milestone) => m === "first_invoice";
    expect(pendingMilestones({ invoiceCount: 1, paidCount: 0 }, seen)).toEqual([]);
  });
});
