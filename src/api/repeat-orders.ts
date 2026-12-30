import { getConfig } from "@/lib/config";
import { getResponseErrorMessage } from "./errors";
import { apiClient } from "./client";
import type { RepeatInterval } from "@/features/item-options/types";

/** "pending": a buyer asked for it; starts when the seller sends the first invoice (or it is paid online). */
export type RepeatStatus = "pending" | "active" | "paused" | "stopped";

export interface FeePreview {
  kobo: number;
  naira: string;
  paid_from: "wallet" | "online_payment";
  note: string;
}

export interface RepeatCycle {
  id: number;
  status: string;
  amount: string;
  created_at: string | null;
  run_on: string | null;
  invoice_id: string | null;
  invoice_status: string | null;
  lines: { description: string; quantity: number }[];
  tracking_url: string;
}

export interface RepeatOrder {
  id: number;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  interval: RepeatInterval;
  interval_label: string;
  status: RepeatStatus;
  source: "store" | "seller";
  next_run_on: string;
  last_run_on: string | null;
  items: string[];
  fulfilment_method: "pickup" | "delivery" | null;
  latest_request: RepeatCycle | null;
  created_at: string | null;
  fee_note: string;
  status_note?: string | null;
}

export interface RepeatItemInput {
  product_id: number;
  quantity: number;
}

export interface RepeatInput {
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  delivery_address?: string | null;
  fulfilment_method?: "pickup" | "delivery" | null;
  interval: RepeatInterval;
  first_run_on: string;
  items: RepeatItemInput[];
}

export interface RepeatPreview {
  amount: string;
  skipped: string[];
  fee: FeePreview | null;
  lines: { description: string; quantity: number; unit_price: string }[];
}

export const repeatKeys = { all: ["repeat-orders"] as const };

const BASE = "/inventory/storefront/repeats";

export async function listRepeats() {
  const { data } = await apiClient.get<{ total: number; items: RepeatOrder[] }>(`${BASE}?limit=50`);
  return data.items;
}

export async function previewRepeat(items: RepeatItemInput[]) {
  const { data } = await apiClient.post<RepeatPreview>(`${BASE}/preview`, { items });
  return data;
}

export async function createRepeat(body: RepeatInput) {
  const { data } = await apiClient.post<RepeatOrder & { url: string }>(BASE, body);
  return data;
}

export async function updateRepeat(id: number, action: "pause" | "resume" | "stop") {
  const { data } = await apiClient.patch<RepeatOrder>(`${BASE}/${id}`, { action });
  return data;
}

// ── Public (buyer link, no login) ────────────────────────────────────────────

export interface PublicRepeat {
  store: { name: string; slug: string | null };
  interval: RepeatInterval;
  interval_label: string;
  status: RepeatStatus;
  next_run_on: string;
  items: string[];
  latest_request: RepeatCycle | null;
  pay_url: string | null;
  status_note?: string | null;
  can_skip: boolean;
  can_stop: boolean;
}

export class PublicRepeatError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const publicBase = (token: string) => `${getConfig().apiBaseUrl}/public/repeats/${encodeURIComponent(token)}`;

export async function getPublicRepeat(token: string): Promise<PublicRepeat | null> {
  const res = await fetch(publicBase(token), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new PublicRepeatError("Unable to load this repeat order right now.", res.status);
  return (await res.json()) as PublicRepeat;
}

export async function actOnPublicRepeat(token: string, action: "skip" | "stop") {
  const res = await fetch(`${publicBase(token)}/${action}`, { method: "POST" });
  const payload: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = res.status === 429 ? "Too many tries. Wait a minute and try again." : "Couldn't update. Try again.";
    throw new PublicRepeatError(getResponseErrorMessage(payload, fallback), res.status);
  }
  return payload as PublicRepeat & { message: string };
}

export const naira = (value: string | number) =>
  `₦${Number(value).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const lagosDate = (iso: string) =>
  new Date(`${iso}T12:00:00+01:00`).toLocaleDateString("en-NG", {
    weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Lagos",
  });
