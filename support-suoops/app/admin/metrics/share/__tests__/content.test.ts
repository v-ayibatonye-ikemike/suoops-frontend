import { expect, it } from "vitest";
import { buildCaption, buildSlides, defaultHeadline, formatValue, isLow, type ShareData } from "../content";
import { crc32 } from "../zip";

const metrics = {
  paid_value: 48_250_000, invoices: 12_400, storefront_orders: 1772, total_businesses: 2303,
  receipts: 0, active_businesses: 643, new_businesses: 163, expenses_tracked: 850_000,
};
const data = (period: ShareData["period"], title: string): ShareData => ({
  period, complete: true, title, dates: "1 Nov – 30 Nov 2026", metrics,
});
const opts = (d: ShareData) => ({ keys: Object.keys(metrics) as never[], hero: null, headline: defaultHeadline(d), closing: "Built for you." });

it("formats numbers to read confidently and flags small ones", () => {
  expect(formatValue("paid_value", 48_250_000)).toBe("₦48.3M");
  expect(formatValue("expenses_tracked", 850_000)).toBe("₦850k");
  expect(formatValue("invoices", 12_400)).toBe("12.4k");
  expect(formatValue("total_businesses", 2303)).toBe("2,303");
  expect(formatValue("paid_value", 1_250_000_000)).toBe("₦1.3B");
  expect(isLow("new_businesses", 9)).toBe(true);
  expect(isLow("paid_value", 48_250_000)).toBe(false);
});

it("shapes weekly and monthly as one image, and half-year and year as carousels", () => {
  const week = buildSlides(data("week", "Week of 7 – 13 Dec 2026"), opts(data("week", "x")));
  expect(week).toHaveLength(1);
  expect(week[0].kind === "single" && [week[0].hero.value, week[0].stats.length]).toEqual(["₦48.3M", 2]);

  const month = data("month", "November 2026");
  expect(defaultHeadline(month)).toBe("November, closed.");
  expect(defaultHeadline({ ...month, complete: false })).toBe("November so far");

  const half = buildSlides(data("half", "H2 2026"), opts(data("half", "H2 2026")));
  expect(half.map(s => s.kind)).toEqual(["cover", "group", "thanks"]);

  const year = data("year", "2026");
  const slides = buildSlides(year, { ...opts(year), hero: "total_businesses" });
  expect(slides.map(s => s.kind === "group" ? s.headline : s.kind)).toEqual(
    ["cover", "The businesses", "The money", "The orders", "thanks"],
  );
  expect(slides[0].kind === "cover" && slides[0].hero.value).toBe("2,303");
  // A zero number is never shown, and the caption lists each shown number once.
  const caption = buildCaption(year, slides, "2026 in numbers", "Built for you.");
  expect(caption).not.toContain("proof they paid");
  expect(caption.match(/2,303/g)).toHaveLength(1);
  expect(caption).toContain("• ₦48.3M paid to small businesses");
});

it("drops everything when no number is switched on", () => {
  const month = data("month", "November 2026");
  expect(buildSlides(month, { ...opts(month), keys: [] })).toEqual([]);
});

it("computes standard ZIP checksums", () => {
  expect(crc32(new TextEncoder().encode("123456789")).toString(16)).toBe("cbf43926");
});
