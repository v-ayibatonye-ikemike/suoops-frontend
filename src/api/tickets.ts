import { apiClient } from "./client";

export type SaleState = "on_sale" | "sold_out" | "started" | "ended";

export interface TicketEvent {
  product_id: number;
  name: string;
  price: string;
  starts_at: string;
  ends_at: string | null;
  starts_label: string;
  venue: string | null;
  online_url: string | null;
  remaining: number | null;
  sale_state: SaleState;
  sold: number;
  checked_in: number;
}

export interface EventInput {
  starts_at: string;
  ends_at?: string | null;
  venue?: string | null;
  online_url?: string | null;
  capacity?: number | null;
}

export type TicketStatus = "valid" | "checked_in" | "void";

export interface Attendee {
  code: string;
  holder_name: string;
  phone: string | null;
  email: string | null;
  invoice_id: string | null;
  seq: number;
  status: TicketStatus;
  issued_at: string | null;
  checked_in_at: string | null;
}

export type CheckInResult =
  | { result: "not_found" }
  | {
    result: "valid" | "already_used" | "wrong_event" | "void";
    holder_name: string;
    code: string;
    seq: number;
    checked_in_at?: string | null;
    event_name?: string;
  };

export const ticketKeys = {
  events: ["ticket-events"] as const,
  attendees: (productId: number) => ["ticket-events", productId, "attendees"] as const,
};

export async function listEvents() {
  const { data } = await apiClient.get<{ items: TicketEvent[] }>("/tickets/events");
  return data.items;
}

export async function saveEvent(productId: number, body: EventInput) {
  const { data } = await apiClient.put<TicketEvent>(`/tickets/events/${productId}`, body);
  return data;
}

export async function removeEvent(productId: number) {
  await apiClient.delete(`/tickets/events/${productId}`);
}

export async function getAttendees(productId: number) {
  const { data } = await apiClient.get<{ event: TicketEvent; items: Attendee[] }>(
    `/tickets/events/${productId}/attendees`,
  );
  return data;
}

export async function downloadAttendeesCsv(productId: number) {
  const { data } = await apiClient.get<Blob>(`/tickets/events/${productId}/attendees.csv`, { responseType: "blob" });
  return data;
}

export async function checkIn(productId: number, code: string) {
  const { data } = await apiClient.post<CheckInResult>(`/tickets/events/${productId}/check-in`, { code });
  return data;
}

export type UndoCheckInResult = { result: "undone" | "not_checked_in" | "not_found"; holder_name?: string };

export async function undoCheckIn(productId: number, code: string) {
  const { data } = await apiClient.post<UndoCheckInResult>(`/tickets/events/${productId}/check-in/undo`, { code });
  return data;
}

/** Store product field: present when the product is an event ticket. */
export interface StoreEvent {
  starts_at: string;
  ends_at: string | null;
  starts_label: string;
  venue: string | null;
  online: boolean;
  sale_state: SaleState;
}

/** The ``datetime-local`` value (Lagos wall time) for an ISO timestamp. */
export function toLagosInput(iso: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

/** Lagos is UTC+1 all year (no daylight saving), so a local input maps to a fixed offset. */
export function fromLagosInput(value: string) {
  return value ? `${value}:00+01:00` : null;
}
