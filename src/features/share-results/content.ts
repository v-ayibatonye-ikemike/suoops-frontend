export type MetricKey = "paid_value" | "orders" | "bookings" | "customers" | "invoices" | "receipts";
export type Period = "week" | "month" | "half" | "year";
export type ShareData = {
  period: Period; complete: boolean; title: string; dates: string;
  business_name: string; store_url: string | null; logo: string | null; brand_color: string | null;
  metrics: Record<MetricKey, number>;
};
export type Stat = { key: MetricKey; value: string; caption: string; short: string };
export type Slide =
  | { kind: "single"; kicker: string; headline: string; hero: Stat; stats: Stat[]; closing: string }
  | { kind: "cover"; kicker: string; headline: string; hero: Stat }
  | { kind: "group"; kicker: string; headline: string; stats: Stat[] }
  | { kind: "thanks"; kicker: string; headline: string; closing: string };

/** Ordered by hero priority. The wording is fixed: businesses choose what to show, not what it says. */
export const METRICS: { key: MetricKey; label: string; caption: string; short: string; money?: boolean }[] = [
  { key: "paid_value", label: "Paid by customers", short: "paid by customers", caption: "paid by our customers", money: true },
  { key: "orders", label: "Orders", short: "orders", caption: "orders placed through our store" },
  { key: "bookings", label: "Bookings", short: "bookings", caption: "appointments booked online" },
  { key: "customers", label: "Customers served", short: "customers served", caption: "customers served" },
  { key: "invoices", label: "Invoices sent", short: "invoices sent", caption: "orders confirmed with a proper invoice" },
  { key: "receipts", label: "Receipts issued", short: "receipts issued", caption: "customers who got a receipt" },
];

const HASHTAGS = "#SmallBusiness #Nigeria #SupportLocal #MadeWithSuoOps";

function compact(value: number, unit: number, suffix: string) {
  const scaled = value / unit;
  return `${Number(scaled.toFixed(scaled >= 100 ? 0 : 1))}${suffix}`;
}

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

export function availableKeys(data: ShareData) {
  return METRICS.filter(m => (data.metrics[m.key] ?? 0) > 0).map(m => m.key);
}

export function storeLabel(data: ShareData) {
  return (data.store_url ?? "suoops.com").replace(/^https?:\/\//, "");
}

export function headline(data: ShareData) {
  const { period, complete, title } = data;
  const month = title.split(" ")[0];
  if (period === "week") return complete ? "Our week in numbers" : "Our week so far";
  if (period === "month") return complete ? `Our ${month} in numbers` : `${month} so far`;
  if (period === "half") return complete ? `${title}: thank you` : `${title} so far`;
  return complete ? `Our ${title} in numbers` : `${title} so far`;
}

export function closing(data: ShareData) {
  return `Thank you for choosing ${data.business_name}.`;
}

export function kicker(data: ShareData) {
  return data.complete ? data.dates : `${data.dates} · so far`;
}

export function note(data: ShareData) {
  return `From SuoOps records, ${data.dates}.`;
}

function stat(data: ShareData, key: MetricKey): Stat {
  const meta = METRICS.find(m => m.key === key)!;
  return { key, value: formatValue(key, data.metrics[key]), caption: meta.caption, short: meta.short };
}

const GROUPS: { headline: string; keys: MetricKey[] }[] = [
  { headline: "Our customers", keys: ["customers", "paid_value", "receipts"] },
  { headline: "Orders and bookings", keys: ["orders", "bookings", "invoices"] },
];

/** Weekly and monthly are one image; half-year and yearly are carousels. */
export function buildSlides(data: ShareData, shown: MetricKey[]): Slide[] {
  const keys = METRICS.map(m => m.key).filter(k => shown.includes(k) && (data.metrics[k] ?? 0) > 0);
  const hero = keys[0];
  if (!hero) return [];
  const top = kicker(data);
  const head = headline(data);
  const rest = keys.slice(1);
  if (data.period === "week" || data.period === "month") {
    return [{
      kind: "single", kicker: top, headline: head, hero: stat(data, hero),
      stats: rest.slice(0, data.period === "week" ? 2 : 3).map(k => stat(data, k)), closing: closing(data),
    }];
  }
  const cover: Slide = { kind: "cover", kicker: top, headline: head, hero: stat(data, hero) };
  const thanks: Slide = {
    kind: "thanks", kicker: top, closing: closing(data),
    headline: `Thank you to every customer who supported us ${data.period === "year" ? "this year" : "these six months"}.`,
  };
  const groups: Slide[] = data.period === "half"
    ? rest.length ? [{ kind: "group", kicker: top, headline: "Behind the numbers", stats: rest.slice(0, 4).map(k => stat(data, k)) }] : []
    : GROUPS
      .map(g => ({ headline: g.headline, stats: g.keys.filter(k => rest.includes(k)).map(k => stat(data, k)) }))
      .filter(g => g.stats.length > 0)
      .map(g => ({ kind: "group" as const, kicker: top, ...g }));
  return [cover, ...groups, thanks];
}

export function buildCaption(data: ShareData, slides: Slide[]) {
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
  const order = data.store_url ? [`Order or book with us: ${data.store_url}`] : [];
  return [`${headline(data)} (${kicker(data)})`, "", ...lines, "", closing(data), ...order, "", HASHTAGS].join("\n");
}
