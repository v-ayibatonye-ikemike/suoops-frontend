import { describe, expect, it } from "vitest";

import { SUGGESTIONS } from "@/features/next-steps/registry";

import { NICHES, defaultItemType, getNiche, storefrontCta, usesJobCards, usesStays } from "../niches";

describe("business niches", () => {
  it("uses the backend keys", () => {
    expect(NICHES.map((n) => n.key).sort()).toEqual([
      "auto_repair", "beauty", "device_repair", "events", "fashion", "food", "home_services", "hotel", "laundry", "logistics",
      "other", "photo_events", "retail", "shoes_leather", "stays",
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

  it("puts job cards first for repair businesses", () => {
    expect(usesJobCards("auto_repair")).toBe("primary");
    expect(usesJobCards("laundry")).toBe("suggested");
    expect(usesJobCards("beauty")).toBeNull();
    expect(getNiche("device_repair")?.nextSteps[0]).toBe("job-cards");
  });

  it("only suggests next steps that exist in the registry", () => {
    for (const niche of NICHES) {
      for (const id of niche.nextSteps) expect(SUGGESTIONS[id], `${niche.key}: ${id}`).toBeDefined();
    }
  });
});
