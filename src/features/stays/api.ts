import { apiClient } from "@/api/client";

import type {
  CalendarSource,
  CautionStatus,
  PublicStayCalendar,
  StayBlock,
  StayBooking,
  StayCalendar,
  StayQuote,
  StayToday,
  StayUnit,
} from "./types";

// ── Public (guest): plain fetch, like the rest of the public store ──

/** Turns a FastAPI error body into the message to show (string detail or pydantic list). */
export function errorDetail(body: unknown): string | null {
  const detail = body && typeof body === "object" && "detail" in body ? (body as { detail: unknown }).detail : null;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    const msgs = detail.flatMap((item: unknown) =>
      item && typeof item === "object" && "msg" in item && typeof item.msg === "string" ? [item.msg.replace(/^Value error, /, "")] : [],
    );
    return msgs.length ? msgs.join(". ") : null;
  }
  return null;
}

async function publicGet<T>(apiBaseUrl: string, path: string, fallback: string): Promise<T> {
  const res = await fetch(`${apiBaseUrl}${path}`, { cache: "no-store" });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(errorDetail(body) ?? fallback);
  return body as T;
}

export function getPublicStayCalendar(apiBaseUrl: string, slug: string, productId: number) {
  return publicGet<PublicStayCalendar>(
    apiBaseUrl,
    `/public/stays/${encodeURIComponent(slug)}/units/${productId}/calendar`,
    "Could not load the free dates. Please try again.",
  );
}

export function getStayQuote(
  apiBaseUrl: string,
  slug: string,
  productId: number,
  params: { check_in: string; check_out: string; guests: number; units: number },
) {
  const query = new URLSearchParams({
    check_in: params.check_in,
    check_out: params.check_out,
    guests: String(params.guests),
    units: String(params.units),
  });
  return publicGet<StayQuote>(
    apiBaseUrl,
    `/public/stays/${encodeURIComponent(slug)}/units/${productId}/quote?${query}`,
    "Could not get the price. Please try again.",
  );
}

// ── Owner ───────────────────────────────────────────────────────

export const staysKeys = {
  units: ["stays", "units"] as const,
  calendar: (start: string, end: string) => ["stays", "calendar", start, end] as const,
  today: (date: string) => ["stays", "today", date] as const,
  booking: (id: number) => ["stays", "booking", id] as const,
};

export async function getStayUnits() {
  const { data } = await apiClient.get<{ units: StayUnit[] }>("/stays/units");
  return data.units;
}

export async function getStayCalendar(start: string, end: string) {
  const { data } = await apiClient.get<StayCalendar>("/stays/calendar", { params: { start, end } });
  return data;
}

export async function getStayToday(date?: string) {
  const { data } = await apiClient.get<StayToday>("/stays/today", { params: date ? { date } : undefined });
  return data;
}

export async function getStayBooking(id: number) {
  const { data } = await apiClient.get<StayBooking>(`/stays/bookings/${id}`);
  return data;
}

export async function cancelStayBooking(id: number) {
  const { data } = await apiClient.post<StayBooking>(`/stays/bookings/${id}/cancel`);
  return data;
}

export async function resolveOverbooking(id: number) {
  const { data } = await apiClient.post<StayBooking>(`/stays/bookings/${id}/resolve-overbooking`);
  return data;
}

export async function settleCaution(
  id: number,
  body: { status: Exclude<CautionStatus, "held">; deducted_amount?: string; reason?: string },
) {
  const { data } = await apiClient.post<StayBooking>(`/stays/bookings/${id}/caution`, body);
  return data;
}

export async function createStayBlock(
  productId: number,
  body: { start_date: string; end_date: string; note?: string | null; units?: number | null },
) {
  const { data } = await apiClient.post<StayBlock>(`/stays/units/${productId}/blocks`, body);
  return data;
}

export async function deleteStayBlock(blockId: number) {
  await apiClient.delete(`/stays/blocks/${blockId}`);
}

export async function resetIcalLink(productId: number) {
  const { data } = await apiClient.post<{ product_id: number; ical_export_url: string }>(
    `/stays/units/${productId}/ical-token`,
  );
  return data;
}

export async function addCalendarSource(productId: number, body: { url: string; label?: string | null }) {
  const { data } = await apiClient.post<CalendarSource>(`/stays/units/${productId}/calendar-sources`, body);
  return data;
}

export async function deleteCalendarSource(sourceId: number) {
  await apiClient.delete(`/stays/calendar-sources/${sourceId}`);
}

export async function syncCalendarSource(sourceId: number) {
  const { data } = await apiClient.post<CalendarSource & { synced: boolean }>(
    `/stays/calendar-sources/${sourceId}/sync`,
  );
  return data;
}
