import type { Identifier, JobStatus, LineKind, QuoteLine, QuoteStatus } from "./types";

import { formatNaira } from "@/features/stays/dates";

export { formatNaira };

/** What the business takes in, with the identifiers worth recording for each. */
export interface ItemPreset {
  key: string;
  label: string;
  placeholder: string;
  identifiers: string[];
}

export const ITEM_PRESETS: readonly ItemPreset[] = [
  { key: "vehicle", label: "Car / vehicle", placeholder: "Toyota Corolla 2012, silver", identifiers: ["Plate number", "Mileage", "VIN / chassis"] },
  { key: "phone", label: "Phone / tablet", placeholder: "iPhone 12, blue, cracked screen", identifiers: ["IMEI", "Passcode given?"] },
  { key: "laptop", label: "Laptop / computer", placeholder: "HP EliteBook 840 G5", identifiers: ["Serial number", "Charger left?"] },
  { key: "electronics", label: "TV / electronics", placeholder: "LG 43-inch TV", identifiers: ["Serial number"] },
  { key: "generator", label: "Generator / machine", placeholder: "Sumec Firman 3.5kVA", identifiers: ["Serial number"] },
  { key: "shoes", label: "Shoes / bag", placeholder: "Brown leather loafers, size 43", identifiers: ["Pairs"] },
  { key: "clothes", label: "Clothes / laundry", placeholder: "3 shirts, 2 trousers, 1 duvet", identifiers: ["Bag / tag colour"] },
  { key: "other", label: "Something else", placeholder: "What did the customer leave?", identifiers: [] },
];

const NICHE_DEFAULT_ITEM: Record<string, string> = {
  auto_repair: "vehicle",
  device_repair: "phone",
  shoes_leather: "shoes",
  laundry: "clothes",
  home_services: "generator",
  fashion: "clothes",
};

export function presetFor(key: string | null | undefined): ItemPreset {
  return ITEM_PRESETS.find((p) => p.key === key) ?? ITEM_PRESETS[ITEM_PRESETS.length - 1];
}

export function defaultItemForNiche(niche: string | null | undefined): string {
  return (niche && NICHE_DEFAULT_ITEM[niche]) || "other";
}

/** Empty identifier rows for a preset, keeping anything the user already typed. */
export function identifierRows(presetKey: string, current: Identifier[]): Identifier[] {
  const filled = current.filter((row) => row.value.trim());
  const names = new Set(filled.map((row) => row.name.toLowerCase()));
  const blanks = presetFor(presetKey).identifiers
    .filter((name) => !names.has(name.toLowerCase()))
    .map((name) => ({ name, value: "" }));
  return [...filled, ...blanks];
}

/** Only rows with both a name and a value are saved. */
export function cleanIdentifiers(rows: Identifier[]): Identifier[] {
  return rows
    .map((row) => ({ name: row.name.trim(), value: row.value.trim() }))
    .filter((row) => row.name && row.value)
    .slice(0, 10);
}

export const STATUS_ORDER: readonly JobStatus[] = [
  "received", "diagnosing", "awaiting_approval", "in_progress", "ready", "collected", "cancelled",
];

/** Short owner-facing names (the customer page uses friendlier wording from the API). */
export const STATUS_LABELS: Record<JobStatus, string> = {
  received: "Received",
  diagnosing: "Diagnosing",
  awaiting_approval: "Awaiting approval",
  in_progress: "In progress",
  ready: "Ready",
  collected: "Collected",
  cancelled: "Cancelled",
};

export const STATUS_STYLES: Record<JobStatus, string> = {
  received: "bg-slate-100 text-slate-800",
  diagnosing: "bg-sky-100 text-sky-900",
  awaiting_approval: "bg-amber-100 text-amber-900",
  in_progress: "bg-indigo-100 text-indigo-900",
  ready: "bg-emerald-100 text-emerald-900",
  collected: "bg-slate-200 text-slate-700",
  cancelled: "bg-red-100 text-red-800",
};

/** Button wording for moving a job to each stage. */
export const STATUS_ACTIONS: Record<JobStatus, string> = {
  received: "Back to received",
  diagnosing: "Start diagnosing",
  awaiting_approval: "Waiting for approval",
  in_progress: "Start work",
  ready: "Mark ready",
  collected: "Customer collected",
  cancelled: "Cancel job",
};

/** Forward steps first (nearest first), then corrections, then Cancel. */
export function sortNextStatuses(current: JobStatus, next: readonly JobStatus[]): JobStatus[] {
  const here = STATUS_ORDER.indexOf(current);
  const rank = (s: JobStatus) => {
    if (s === "cancelled") return 1000;
    const at = STATUS_ORDER.indexOf(s);
    return at > here ? at : 100 + at;
  };
  return [...next].sort((a, b) => rank(a) - rank(b));
}

export const JOB_FILTERS: { key: string; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "received", label: "Received" },
  { key: "diagnosing", label: "Diagnosing" },
  { key: "awaiting_approval", label: "Awaiting approval" },
  { key: "in_progress", label: "In progress" },
  { key: "ready", label: "Ready" },
  { key: "collected", label: "Collected" },
  { key: "all", label: "All" },
];

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  draft: "Draft",
  sent: "Sent",
  approved: "Approved",
  declined: "Declined",
  invoiced: "Invoiced",
  cancelled: "Cancelled",
  expired: "Expired",
};

export const QUOTE_STATUS_STYLES: Record<QuoteStatus, string> = {
  draft: "bg-slate-100 text-slate-800",
  sent: "bg-sky-100 text-sky-900",
  approved: "bg-emerald-100 text-emerald-900",
  declined: "bg-red-100 text-red-800",
  invoiced: "bg-indigo-100 text-indigo-900",
  cancelled: "bg-slate-200 text-slate-700",
  expired: "bg-amber-100 text-amber-900",
};

export const KIND_LABELS: Record<LineKind, string> = { parts: "Parts", labour: "Labour", other: "Other" };

export const blankLine = (kind: LineKind = "parts"): QuoteLine => ({
  description: "", kind, quantity: 1, unit_price: "", customer_supplied: false,
});

const toKobo = (value: string) => Math.round((Number(String(value).replace(/,/g, "")) || 0) * 100);

/** Live totals while editing; mirrors the backend (customer-supplied lines cost nothing). */
export function quoteTotals(lines: readonly QuoteLine[]): { parts: number; labour: number; other: number; total: number } {
  const kobo = { parts: 0, labour: 0, other: 0 };
  for (const line of lines) {
    if (line.customer_supplied) continue;
    kobo[line.kind] += toKobo(line.unit_price) * Math.max(1, Math.floor(line.quantity || 1));
  }
  const total = kobo.parts + kobo.labour + kobo.other;
  return { parts: kobo.parts / 100, labour: kobo.labour / 100, other: kobo.other / 100, total: total / 100 };
}

/** Lines ready to send: blank rows dropped, prices as plain numbers, free lines at zero. */
export function cleanLines(lines: readonly QuoteLine[]): QuoteLine[] {
  return lines
    .filter((line) => line.description.trim())
    .map((line) => ({
      description: line.description.trim(),
      kind: line.kind,
      quantity: Math.min(999, Math.max(1, Math.floor(Number(line.quantity) || 1))),
      unit_price: line.customer_supplied ? "0" : String(toKobo(line.unit_price) / 100),
      customer_supplied: line.customer_supplied,
    }));
}

/** A deposit must leave at least ₦100 for the balance and be at least ₦100 itself (backend rule). */
export function depositError(deposit: string, total: number): string | null {
  if (!deposit.trim()) return null;
  const value = toKobo(deposit) / 100;
  if (value < 100) return "The deposit must be at least ₦100.";
  if (value > total - 100) return "Leave at least ₦100 for the balance.";
  return null;
}

/** wa.me link with the message, to the customer's number when we have one. */
export function whatsappShareUrl(text: string, phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  const to = digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

export function jobShareText(customerName: string, tag: string, item: string, url: string): string {
  const first = customerName.trim().split(/\s+/)[0];
  return `Hello${first ? ` ${first}` : ""}, we have your ${item} (job ${tag}). Follow its progress here: ${url}`;
}

export const lagosDate = (iso: string | null | undefined) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00+01:00` : iso).toLocaleDateString("en-NG", {
    day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos",
  }) : "";

export const lagosDateTime = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-NG", {
    day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
  }) : "";

/** Today in Lagos as YYYY-MM-DD, offset by ``days``. */
export function lagosIsoDate(days = 0, now = new Date()): string {
  const shifted = new Date(now.getTime() + days * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(shifted);
}

export const HANDOVER_STATUSES: readonly JobStatus[] = ["ready", "collected"];
export const INVOICE_FIRST = "Create the invoice before handing over";

/** Ready and Collected stay locked until the job has an invoice (backend returns 409 otherwise). */
export function handoverBlocked(job: { invoice: unknown; next_statuses: readonly JobStatus[] }): boolean {
  return !job.invoice && job.next_statuses.some((s) => HANDOVER_STATUSES.includes(s));
}

/** Every invoice is sent to the buyer, so we need their WhatsApp number or email first. */
export function needsContact(c: { customer_phone: string | null; customer_email: string | null }): boolean {
  return !(c.customer_phone || c.customer_email);
}

/** Contact fields to send with an invoice request; blanks dropped. */
export function contactPayload(phone: string, email: string): { customer_phone?: string; customer_email?: string } {
  const out: { customer_phone?: string; customer_email?: string } = {};
  if (phone.trim()) out.customer_phone = phone.trim();
  if (email.trim()) out.customer_email = email.trim();
  return out;
}

/** Seller-facing fee line shown before and after an invoice is created. */
export function feeText(fee: { naira: string; paid_from: "wallet" | "online_payment" }): string {
  const where = fee.paid_from === "wallet" ? "from your SuoOps wallet" : "from the online payment";
  return `SuoOps fee: ${formatNaira(fee.naira)} ${where}. It applies to every invoice, even free or ₦0 work (minimum fee), and is not refunded if the invoice is cancelled.`;
}
