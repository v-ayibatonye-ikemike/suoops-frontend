import { describe, expect, it } from "vitest";

import { visibleTools, type ToolFlags } from "../menu-tools";

const shown = (flags: ToolFlags) => Object.entries(flags).filter(([, on]) => on).map(([tool]) => tool).sort();

describe("visibleTools", () => {
  it("shows only the niche's own tools", () => {
    expect(shown(visibleTools({ business_niche: "retail" }))).toEqual(["deliveries"]);
    expect(shown(visibleTools({ business_niche: "auto_repair" }))).toEqual(["job_cards", "quotes"]);
    expect(shown(visibleTools({ business_niche: "beauty" }))).toEqual([]);
    expect(shown(visibleTools({ business_niche: "hotel" }))).toEqual(["stays"]);
  });

  it("shows only tools in use when no niche is chosen", () => {
    expect(shown(visibleTools({ business_niche: null }))).toEqual([]);
    expect(shown(visibleTools(undefined))).toEqual([]);
    expect(shown(visibleTools({ business_niche: null, has_board_card: true, has_rider_link: true })))
      .toEqual(["board", "deliveries"]);
  });

  it("keeps tools in use even when the owner turned them off", () => {
    const usage = { business_niche: "beauty", has_quotes: true, menu_tools: { quotes: false } };
    expect(visibleTools(usage).quotes).toBe(true);
  });

  it("follows the owner's own choices over the niche defaults", () => {
    const usage = { business_niche: "retail", menu_tools: { deliveries: false, quotes: true } };
    expect(shown(visibleTools(usage))).toEqual(["quotes"]);
  });
});
