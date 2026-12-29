import { describe, expect, it } from "vitest";

import {
  estimateStay,
  isCheckInDisabled,
  isValidCheckOut,
  latestCheckOut,
  monthGrid,
  stayRuleError,
} from "../dates";

// 2027-01-08 is a Friday.
const taken = new Set(["2027-01-12", "2027-01-13"]);

describe("estimateStay", () => {
  it("charges Friday and Saturday nights at the weekend price", () => {
    const quote = estimateStay({ nightly_price: "50000", weekend_price: "60000", cleaning_fee: "5000", caution_fee: "20000" }, "2027-01-07", "2027-01-10");
    expect(quote).toMatchObject({ nights: 3, weekdayNights: 1, weekendNights: 2, nightsTotal: 170000, total: 195000 });
  });

  it("multiplies nights and per-unit fees by rooms, and falls back to the nightly price", () => {
    const quote = estimateStay({ nightly_price: 30000, cleaning_fee: 2000, caution_fee: null }, "2027-01-08", "2027-01-10", 2);
    expect(quote).toMatchObject({ nightsTotal: 120000, cleaningFee: 4000, cautionFee: 0, total: 124000 });
  });
});

describe("date range rules", () => {
  it("blocks past, taken and too-far check-ins", () => {
    expect(isCheckInDisabled("2027-01-05", taken, "2027-01-06")).toBe(true);
    expect(isCheckInDisabled("2027-01-12", taken, "2027-01-06")).toBe(true);
    expect(isCheckInDisabled("2028-01-06", taken, "2027-01-06")).toBe(true);
    expect(isCheckInDisabled("2027-01-10", taken, "2027-01-06")).toBe(false);
  });

  it("allows checking out on the morning of a taken night but not staying through it", () => {
    expect(isValidCheckOut("2027-01-10", "2027-01-12", taken)).toBe(true);
    expect(isValidCheckOut("2027-01-10", "2027-01-13", taken)).toBe(false);
    expect(isValidCheckOut("2027-01-10", "2027-01-10", taken)).toBe(false);
    expect(latestCheckOut("2027-01-10", taken)).toBe("2027-01-12");
    expect(latestCheckOut("2027-01-14", taken)).toBeNull();
  });

  it("words rule errors like the server", () => {
    const rules = { min_nights: 2, max_nights: 7, max_guests: 2, units_available: 1 };
    expect(stayRuleError("Flat", rules, 1, 1, 1)).toBe("Flat needs a minimum of 2 nights.");
    expect(stayRuleError("Flat", rules, 8, 1, 1)).toBe("Flat can be booked for at most 7 nights.");
    expect(stayRuleError("Flat", rules, 3, 3, 1)).toBe("Flat sleeps at most 2 guests.");
    expect(stayRuleError("Flat", rules, 3, 2, 1)).toBeNull();
  });
});

describe("monthGrid", () => {
  it("starts weeks on Monday with leading blanks", () => {
    const grid = monthGrid("2027-01-01"); // a Friday
    expect(grid.slice(0, 5)).toEqual([null, null, null, null, "2027-01-01"]);
    expect(grid.filter(Boolean)).toHaveLength(31);
  });
});
