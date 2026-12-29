/**
 * Pure date and price helpers for stays. Dates are Lagos calendar dates as
 * `YYYY-MM-DD`; nights run over [check_in, check_out). These mirror the
 * backend so the picker and the estimate match what the server will quote.
 */

export const MAX_AHEAD_DAYS = 365;

const toUtc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const fromUtc = (date: Date) => date.toISOString().slice(0, 10);

/** Today in Lagos as `YYYY-MM-DD`. */
export function lagosToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(now);
}

export function addDays(iso: string, days: number): string {
  const date = toUtc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

/** Whole days from `a` to `b` (negative when `b` is earlier). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b).getTime() - toUtc(a).getTime()) / 86_400_000);
}

/** The nights of a stay: every date in [checkIn, checkOut). */
export function stayNights(checkIn: string, checkOut: string): string[] {
  const count = daysBetween(checkIn, checkOut);
  return Array.from({ length: Math.max(0, count) }, (_, i) => addDays(checkIn, i));
}

/** Friday and Saturday nights use the weekend price. */
export function isWeekendNight(iso: string): boolean {
  const day = toUtc(iso).getUTCDay();
  return day === 5 || day === 6;
}

/** A date can't be a check-in when it is past, too far ahead, or that night is taken. */
export function isCheckInDisabled(iso: string, unavailable: ReadonlySet<string>, today: string): boolean {
  const offset = daysBetween(today, iso);
  return offset < 0 || offset >= MAX_AHEAD_DAYS || unavailable.has(iso);
}

/** A check-out is valid when it is after check-in and every night before it is free. */
export function isValidCheckOut(checkIn: string, checkOut: string, unavailable: ReadonlySet<string>): boolean {
  if (daysBetween(checkIn, checkOut) < 1) return false;
  return stayNights(checkIn, checkOut).every((night) => !unavailable.has(night));
}

/**
 * The latest possible check-out for a check-in: the first taken night after
 * it (guests can still check out that morning), or null when nothing is taken.
 */
export function latestCheckOut(checkIn: string, unavailable: ReadonlySet<string>): string | null {
  let first: string | null = null;
  for (const date of unavailable) {
    if (date > checkIn && (first === null || date < first)) first = date;
  }
  return first;
}

export interface StayPricing {
  nightly_price: string | number;
  weekend_price?: string | number | null;
  cleaning_fee?: string | number | null;
  caution_fee?: string | number | null;
}

export interface StayEstimate {
  nights: number;
  weekdayNights: number;
  weekendNights: number;
  nightsTotal: number;
  cleaningFee: number;
  cautionFee: number;
  /** What the guest pays now, including the refundable caution fee. */
  total: number;
}

const money = (value: string | number | null | undefined) => {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Local price estimate (fees are per unit, like the server). The server quote is final. */
export function estimateStay(pricing: StayPricing, checkIn: string, checkOut: string, units = 1): StayEstimate {
  const nightly = money(pricing.nightly_price);
  const weekend = money(pricing.weekend_price) || nightly;
  const nights = stayNights(checkIn, checkOut);
  const weekendNights = nights.filter(isWeekendNight).length;
  const weekdayNights = nights.length - weekendNights;
  const perUnit = weekdayNights * nightly + weekendNights * weekend;
  const nightsTotal = round2(perUnit * units);
  const cleaningFee = round2(money(pricing.cleaning_fee) * units);
  const cautionFee = round2(money(pricing.caution_fee) * units);
  return {
    nights: nights.length,
    weekdayNights,
    weekendNights,
    nightsTotal,
    cleaningFee,
    cautionFee,
    total: round2(nightsTotal + cleaningFee + cautionFee),
  };
}

export interface StayRules {
  min_nights: number;
  max_nights: number | null;
  max_guests: number | null;
  units_available: number;
}

/** Client-side check of the same rules the quote enforces, worded like the server. */
export function stayRuleError(name: string, rules: StayRules, nights: number, guests: number, units: number): string | null {
  if (nights < 1) return "Check-out must be after check-in.";
  if (nights < rules.min_nights) return `${name} needs a minimum of ${rules.min_nights} night${rules.min_nights === 1 ? "" : "s"}.`;
  if (rules.max_nights != null && nights > rules.max_nights) return `${name} can be booked for at most ${rules.max_nights} nights.`;
  if (units > rules.units_available) return `${name}: only ${rules.units_available} available to book.`;
  if (rules.max_guests != null && guests > rules.max_guests * units) return `${name} sleeps at most ${rules.max_guests * units} guests.`;
  return null;
}

/** "Mon 11 Jan" */
export function formatStayDate(iso: string): string {
  return toUtc(iso).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** "11–14 Jan" or "30 Jan – 2 Feb" */
export function formatStayRange(checkIn: string, checkOut: string): string {
  const a = toUtc(checkIn);
  const b = toUtc(checkOut);
  const month = (d: Date) => d.toLocaleDateString("en-NG", { month: "short", timeZone: "UTC" });
  if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) {
    return `${a.getUTCDate()}–${b.getUTCDate()} ${month(b)}`;
  }
  return `${a.getUTCDate()} ${month(a)} – ${b.getUTCDate()} ${month(b)}`;
}

/** First day (`YYYY-MM-01`) of the month containing `iso`, shifted by `offset` months. */
export function monthStart(iso: string, offset = 0): string {
  const date = toUtc(iso);
  return fromUtc(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)));
}

/** Month grid starting Monday: leading `null`s, then every date of the month. */
export function monthGrid(firstOfMonth: string): (string | null)[] {
  const first = toUtc(firstOfMonth);
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => addDays(firstOfMonth, i)),
  ];
}

export function monthLabel(firstOfMonth: string): string {
  return toUtc(firstOfMonth).toLocaleDateString("en-NG", { month: "long", year: "numeric", timeZone: "UTC" });
}

export const formatNaira = (value: number | string | null | undefined) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 0 }).format(
    typeof value === "number" ? value : Number(value ?? 0) || 0,
  );
