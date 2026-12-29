import { apiClient } from "./client";
import { getConfig } from "@/lib/config";

/** The seller's booking terms, shown before booking and on the customer's booking page. */
export interface BookingPolicy {
  reminders: boolean;
  reschedule_cutoff_hours: number;
  max_reschedules: number;
  cancellation_policy: string | null;
  deposit_kept_on_cancel: boolean;
  summary: string;
}

export type ConfirmationStatus = "confirmed" | "no_reply" | "cancelled" | "no_show" | "not_sent";

/** What the customer can do with a time-slot booking (tracking page). */
export interface CustomerAppointment {
  status: ConfirmationStatus | null;
  starts_at: string;
  duration_minutes: number | null;
  confirmed_at: string | null;
  can_confirm: boolean;
  can_reschedule: boolean;
  reschedule_blocked_reason: string | null;
  reschedule_deadline: string | null;
  reschedules_left: number;
  can_cancel: boolean;
  policy: BookingPolicy;
}

/** Confirmation status the seller sees on each booking. */
export interface SellerAppointment {
  confirmation: ConfirmationStatus;
  reminded_at: string | null;
  confirmed_at: string | null;
  cancelled_by_customer: boolean;
  no_show?: boolean;
  reschedule_count: number;
}

export interface SlotList { date: string; timezone: string; slots: string[] }

export class AppointmentError extends Error {}

/** "YYYY-MM-DD" + "HH:MM" in Lagos time (UTC+1, no daylight saving) → ISO string. */
export const lagosStart = (date: string, time: string) => `${date}T${time}:00+01:00`;

async function publicCall<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const { apiBaseUrl } = getConfig();
  const res = await fetch(`${apiBaseUrl}/public/orders/${encodeURIComponent(token)}${path}`, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = body && typeof body.detail === "string" ? body.detail : null;
    throw new AppointmentError(detail ?? (res.status === 429 ? "Too many tries. Please wait a bit." : "Something went wrong. Please try again."));
  }
  return body as T;
}

type PublicResult = { needed_by: string; appointment: CustomerAppointment | null };

export const confirmAppointment = (token: string) =>
  publicCall<PublicResult>(token, "/appointment/confirm", { method: "POST" });

export const cancelAppointment = (token: string) =>
  publicCall<PublicResult>(token, "/appointment/cancel", { method: "POST" });

export const rescheduleAppointment = (token: string, startsAt: string) =>
  publicCall<PublicResult>(token, "/appointment/reschedule", { method: "POST", body: JSON.stringify({ starts_at: startsAt }) });

export const getAppointmentSlots = (token: string, date: string) =>
  publicCall<SlotList>(token, `/appointment/slots?date=${encodeURIComponent(date)}`);

export const stopRebookReminders = (token: string) =>
  publicCall<{ rebook_opt_out: boolean }>(token, "/rebook-opt-out", { method: "POST" });

const sellerPath = "/inventory/storefront/requests";

export async function getSellerSlots(requestId: number, date: string) {
  const { data } = await apiClient.get<SlotList>(`${sellerPath}/${requestId}/slots`, { params: { date } });
  return data;
}

export async function sellerReschedule(requestId: number, startsAt: string) {
  const { data } = await apiClient.post<{ id: number; needed_by: string; appointment: SellerAppointment | null }>(
    `${sellerPath}/${requestId}/reschedule`, { starts_at: startsAt },
  );
  return data;
}

/** The customer didn't turn up. The invoice is kept; any deposit follows the seller's policy. */
export async function markNoShow(requestId: number) {
  const { data } = await apiClient.post<{ id: number; message: string; appointment: SellerAppointment | null }>(
    `${sellerPath}/${requestId}/no-show`,
  );
  return data;
}
