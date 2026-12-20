export type MetricKey =
  | "paid_value" | "invoices" | "storefront_orders" | "total_businesses"
  | "receipts" | "active_businesses" | "new_businesses" | "expenses_tracked";
export type Period = "week" | "month" | "half" | "year";
export type ShareData = {
  period: Period; complete: boolean; title: string; dates: string; metrics: Record<MetricKey, number>;
};
export type Stat = { key: MetricKey; value: string; caption: string; short: string };
export type Slide =
  | { kind: "single"; kicker: string; headline: string; hero: Stat; stats: Stat[]; closing: string }
  | { kind: "cover"; kicker: string; headline: string; hero: Stat }
  | { kind: "group"; kicker: string; headline: string; stats: Stat[] }
  | { kind: "thanks"; kicker: string; headline: string; closing: string };

/** Ordered by hero priority: proof of value first. */
export const METRICS: { key: MetricKey; label: string; caption: string; short: string; money?: boolean; low: number }[] = [
  { key: "paid_value", short: "paid to businesses", label: "Value of invoices paid", caption: "paid to small businesses", money: true, low: 1_000_000 },
  { key: "invoices", short: "invoices created", label: "Invoices created", caption: "orders written down, not remembered", low: 100 },
  { key: "storefront_orders", short: "storefront orders", label: "Storefront orders", caption: "orders placed without a phone call", low: 20 },
  { key: "total_businesses", short: "businesses on SuoOps", label: "Total businesses", caption: "businesses now run on SuoOps", low: 100 },
  { key: "receipts", short: "receipts issued", label: "Receipts issued", caption: "customers who got proof they paid", low: 50 },
  { key: "active_businesses", short: "active businesses", label: "Active businesses", caption: "businesses sent invoices", low: 20 },
  { key: "new_businesses", short: "new businesses", label: "Businesses that joined", caption: "new businesses joined SuoOps", low: 10 },
  { key: "expenses_tracked", short: "expenses tracked", label: "Expenses tracked", caption: "spending tracked, ready for tax time", money: true, low: 500_000 },
];

export const CLOSING = "Built for the businesses that keep Africa moving.";
export const HASHTAGS = "#SuoOps #SmallBusiness #Nigeria #Africa #Entrepreneurs";

function compact(value: number, unit: number, suffix: string) {
  const scaled = value / unit;
  return `${Number(scaled.toFixed(scaled >= 100 ? 0 : 1))}${suffix}`;
}

/** ₦48.2M, ₦850k, 12.4k, 1,214: confident and readable at a glance. */
export function formatValue(key: MetricKey, value: number) {
  const money = METRICS.find(m => m.key === key)?.money;
  const v = Math.max(0, value);
  let text: string;
  if (v >= 1e9) text = compact(v, 1e9, "B");
  else if (v >= 1e6) text = compact(v, 1e6, "M");
  else if (v >= (money ? 1e3 : 1e4)) text = compact(v, 1e3, "k");
  else text = Math.round(v).toLocaleString("en-NG");
  return money ? `₦${text}` : text;
}

export function isLow(key: MetricKey, value: number) {
  return value < (METRICS.find(m => m.key === key)?.low ?? 0);
}

export function availableKeys(data: ShareData) {
  return METRICS.filter(m => (data.metrics[m.key] ?? 0) > 0).map(m => m.key);
}

export function pickHero(keys: MetricKey[]) {
  return METRICS.find(m => keys.includes(m.key))?.key ?? null;
}

export function defaultHeadline(data: ShareData) {
  const { period, complete, title } = data;
  const month = title.split(" ")[0];
  if (period === "week") return complete ? "This week on SuoOps" : "This week so far";
  if (period === "month") return complete ? `${month}, closed.` : `${month} so far`;
  if (period === "half") {
    const half = title.startsWith("H1") ? "the first half" : "the second half";
    return complete ? `${title}: ${half}` : `${title} so far`;
  }
  return complete ? `${title} in numbers` : `${title} so far`;
}

export function kicker(data: ShareData) {
  return data.complete ? data.dates : `${data.dates} · so far`;
}

function stat(data: ShareData, key: MetricKey): Stat {
  const meta = METRICS.find(m => m.key === key)!;
  return { key, value: formatValue(key, data.metrics[key]), caption: meta.caption, short: meta.short };
}

const GROUPS: { headline: string; keys: MetricKey[] }[] = [
  { headline: "The businesses", keys: ["new_businesses", "total_businesses", "active_businesses"] },
  { headline: "The money", keys: ["paid_value", "expenses_tracked"] },
  { headline: "The orders", keys: ["storefront_orders", "invoices", "receipts"] },
];

/** Weekly and monthly are one image; half-year and yearly are carousels. */
export function buildSlides(
  data: ShareData, opts: { keys: MetricKey[]; hero: MetricKey | null; headline: string; closing: string },
): Slide[] {
  const keys = METRICS.map(m => m.key).filter(k => opts.keys.includes(k) && (data.metrics[k] ?? 0) > 0);
  const hero = opts.hero && keys.includes(opts.hero) ? opts.hero : pickHero(keys);
  if (!hero) return [];
  const top = kicker(data);
  const rest = keys.filter(k => k !== hero);
  if (data.period === "week" || data.period === "month") {
    return [{
      kind: "single", kicker: top, headline: opts.headline, hero: stat(data, hero),
      stats: rest.slice(0, data.period === "week" ? 2 : 3).map(k => stat(data, k)), closing: opts.closing,
    }];
  }
  const cover: Slide = { kind: "cover", kicker: top, headline: opts.headline, hero: stat(data, hero) };
  const thanks: Slide = {
    kind: "thanks", kicker: top, closing: opts.closing,
    headline: `Thank you to every business that trusted SuoOps ${data.period === "year" ? "this year" : "these six months"}.`,
  };
  if (data.period === "half") {
    const behind: Slide[] = rest.length
      ? [{ kind: "group", kicker: top, headline: "Behind the numbers", stats: rest.slice(0, 4).map(k => stat(data, k)) }]
      : [];
    return [cover, ...behind, thanks];
  }
  const groups: Slide[] = GROUPS
    .map(g => ({ headline: g.headline, stats: g.keys.filter(k => keys.includes(k)).map(k => stat(data, k)) }))
    .filter(g => g.stats.length > 0)
    .map(g => ({ kind: "group", kicker: top, ...g }));
  return [cover, ...groups, thanks];
}

export function buildCaption(data: ShareData, slides: Slide[], headline: string, closing: string) {
  const seen = new Set<MetricKey>();
  const lines: string[] = [];
  for (const slide of slides) {
    const stats = slide.kind === "single" ? [slide.hero, ...slide.stats]
      : slide.kind === "cover" ? [slide.hero] : slide.kind === "group" ? slide.stats : [];
    for (const s of stats) {
      if (seen.has(s.key)) continue;
      seen.add(s.key);
      lines.push(`• ${s.value} ${s.caption}`);
    }
  }
  return [
    `${headline} (${kicker(data)})`, "", ...lines, "", closing,
    "Invoices, storefront orders and receipts for small businesses, right from WhatsApp. suoops.com",
    "", HASHTAGS,
  ].join("\n");
}
