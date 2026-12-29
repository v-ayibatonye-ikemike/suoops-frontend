import { describe, expect, it } from "vitest";

import { SUGGESTIONS } from "@/features/next-steps/registry";

import { NICHES, defaultItemType, getNiche, storefrontCta, usesStays } from "../niches";

describe("business niches", () => {
  it("uses the backend keys", () => {
    expect(NICHES.map((n) => n.key).sort()).toEqual([
      "beauty", "events", "fashion", "food", "home_services", "hotel", "laundry", "logistics", "other", "photo_events", "retail", "stays",
    ]);
  });

  it("gives each niche sensible item and CTA defaults", () => {
    expect(defaultItemType("stays")).toBe("stay");
    expect(usesStays("stays")).toBe(true);
    expect(usesStays("hotel")).toBe(true);
    expect(storefrontCta("hotel")).toBe("Check availability");
    expect(defaultItemType("beauty")).toBe("service");
    expect(defaultItemType("retail")).toBe("physical");
    expect(defaultItemType(null)).toBe("physical");
    expect(defaultItemType("unknown")).toBe("physical");
    expect(storefrontCta("stays")).toBe("Check availability");
    expect(getNiche("nope")).toBeNull();
  });

  it("only suggests next steps that exist in the registry", () => {
    for (const niche of NICHES) {
      for (const id of niche.nextSteps) expect(SUGGESTIONS[id], `${niche.key}: ${id}`).toBeDefined();
    }
  });
});
