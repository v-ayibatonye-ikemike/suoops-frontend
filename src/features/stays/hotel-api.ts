import { apiClient } from "@/api/client";

import type {
  FlagReason,
  FrontDesk,
  GuestFlag,
  HousekeepingTask,
  IdType,
  NightlyReport,
  RegisterEntry,
  RoomBoard,
  RoomStatus,
  StayBooking,
  StayRoom,
  UnitSettings,
} from "./types";

export const hotelKeys = {
  rooms: (date: string) => ["stays", "rooms", date] as const,
  housekeeping: ["stays", "housekeeping"] as const,
  frontDesk: (date: string) => ["stays", "front-desk", date] as const,
  settings: (productId: number) => ["stays", "settings", productId] as const,
  register: (q: string) => ["stays", "register", q] as const,
  report: (date: string) => ["stays", "report", date] as const,
};

/** Room/assignment actions may come back with warnings (e.g. "Room 101 is still dirty"). */
export type WithWarnings<T> = T & { warnings?: string[] };

// ── Unit settings (price rules, discounts, deposit, ID check) ──

export async function getUnitSettings(productId: number) {
  const { data } = await apiClient.get<UnitSettings>(`/stays/units/${productId}/settings`);
  return data;
}

export async function saveUnitSettings(productId: number, body: Omit<UnitSettings, "product_id">) {
  const { data } = await apiClient.put<UnitSettings>(`/stays/units/${productId}/settings`, body);
  return data;
}

// ── Rooms & housekeeping ──

export async function getRoomBoard(date?: string) {
  const { data } = await apiClient.get<RoomBoard>("/stays/rooms", { params: date ? { date } : undefined });
  return data;
}

export async function addRooms(productId: number, names: string[]) {
  const { data } = await apiClient.post<{ rooms: StayRoom[] }>(`/stays/units/${productId}/rooms`, { names });
  return data.rooms;
}

export async function renameRoom(roomId: number, body: { name?: string; sort_order?: number }) {
  const { data } = await apiClient.patch<StayRoom>(`/stays/rooms/${roomId}`, body);
  return data;
}

export async function deleteRoom(roomId: number) {
  await apiClient.delete(`/stays/rooms/${roomId}`);
}

export async function setRoomStatus(
  roomId: number,
  body: {
    status: RoomStatus;
    reason?: string | null;
    start?: string | null;
    until?: string | null;
    cancel_out_of_order?: boolean;
  },
) {
  const { data } = await apiClient.patch<{ room: StayRoom; warnings: string[] }>(`/stays/rooms/${roomId}/status`, body);
  return data;
}

export async function getHousekeeping() {
  const { data } = await apiClient.get<{ tasks: HousekeepingTask[] }>("/stays/housekeeping");
  return data.tasks;
}

export async function finishHousekeeping(taskId: number) {
  await apiClient.post(`/stays/housekeeping/${taskId}/done`);
}

// ── Front desk ──

export async function getFrontDesk(date?: string) {
  const { data } = await apiClient.get<FrontDesk>("/stays/front-desk", { params: date ? { date } : undefined });
  return data;
}

export async function assignRooms(bookingId: number, roomIds: number[], override = false) {
  const { data } = await apiClient.post<WithWarnings<StayBooking>>(`/stays/bookings/${bookingId}/rooms`, {
    room_ids: roomIds,
    override,
  });
  return data;
}

export async function checkIn(bookingId: number, body: { room_ids?: number[] | null; override?: boolean } = {}) {
  const { data } = await apiClient.post<WithWarnings<StayBooking>>(`/stays/bookings/${bookingId}/check-in`, body);
  return data;
}

export interface EarlyCheckout {
  unused_nights: number;
  unused_amount: string;
  released: boolean;
  credited: string;
  refund_due: string;
  adjustments: string[];
}

export async function checkOut(bookingId: number, releaseUnusedNights = false) {
  const { data } = await apiClient.post<StayBooking & { early_checkout: EarlyCheckout }>(
    `/stays/bookings/${bookingId}/check-out`,
    { release_unused_nights: releaseUnusedNights },
  );
  return data;
}

export type PaidVia = "cash" | "transfer" | "pos";

/** Edit (reissue) or waive the balance of a deposit stay. */
export async function changeBalance(bookingId: number, body: { amount: string } | { waive: true }) {
  const { data } = await apiClient.post<StayBooking & { balance_invoice_id: string | null }>(
    `/stays/bookings/${bookingId}/balance`,
    body,
  );
  return data;
}

export async function extendStay(bookingId: number, body: { check_out: string; unit_price?: string | null }) {
  const { data } = await apiClient.post<StayBooking & { extra_invoice_id: string; extra_amount: string }>(
    `/stays/bookings/${bookingId}/extend`,
    body,
  );
  return data;
}

export interface WalkInBody {
  product_id: number;
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  check_out: string;
  guests: number;
  units: number;
  unit_price?: string | null;
  room_ids?: number[] | null;
  override?: boolean;
  notes?: string | null;
  /** How the guest paid at the desk; leave out to send them the invoice to pay. */
  paid_via?: PaidVia | null;
}

export async function walkIn(body: WalkInBody) {
  const { data } = await apiClient.post<WithWarnings<StayBooking> & { request_id: number }>(
    "/stays/front-desk/walk-in",
    body,
  );
  return data;
}

// ── Guest ID check (shortlets) ──

export async function getGuestIdFile(bookingId: number) {
  const { data } = await apiClient.get<Blob>(`/stays/bookings/${bookingId}/guest-id`, { responseType: "blob" });
  return data;
}

export async function reviewGuestId(bookingId: number, approve: boolean, note?: string) {
  const { data } = await apiClient.post<StayBooking>(`/stays/bookings/${bookingId}/guest-id/review`, {
    approve,
    note: note || null,
  });
  return data;
}

// ── Guest flags ──

export async function flagGuest(bookingId: number, reason: FlagReason, note?: string) {
  const { data } = await apiClient.post<GuestFlag>(`/stays/bookings/${bookingId}/flags`, { reason, note: note || null });
  return data;
}

export async function deleteFlag(flagId: number) {
  await apiClient.delete(`/stays/flags/${flagId}`);
}

// ── Guest register ──

export interface RegisterBody {
  booking_id?: number | null;
  room_id?: number | null;
  full_name: string;
  phone?: string | null;
  id_type: IdType;
  id_number?: string | null;
  nationality?: string | null;
  arriving_from?: string | null;
  next_destination?: string | null;
  guests_count: number;
  arrival_date: string;
  departure_date?: string | null;
  signature_name?: string | null;
  consent: boolean;
}

export async function getRegister(q?: string) {
  const { data } = await apiClient.get<{ entries: RegisterEntry[] }>("/stays/register", {
    params: q ? { q } : undefined,
  });
  return data.entries;
}

export async function getRegisterEntry(id: number) {
  const { data } = await apiClient.get<RegisterEntry>(`/stays/register/${id}`);
  return data;
}

export async function createRegisterEntry(body: RegisterBody) {
  const { data } = await apiClient.post<RegisterEntry>("/stays/register", body);
  return data;
}

export async function uploadRegisterPhoto(id: number, file: File) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await apiClient.post<RegisterEntry>(`/stays/register/${id}/photo`, form);
  return data;
}

export async function getRegisterPhoto(id: number) {
  const { data } = await apiClient.get<Blob>(`/stays/register/${id}/photo`, { responseType: "blob" });
  return data;
}

export async function deleteRegisterEntry(id: number) {
  await apiClient.delete(`/stays/register/${id}`);
}

export async function purgeRegister(olderThanMonths: number) {
  const { data } = await apiClient.post<{ entries_deleted: number; id_files_deleted: number; cutoff: string }>(
    "/stays/register/purge",
    { older_than_months: olderThanMonths },
  );
  return data;
}

// ── Nightly report ──

export async function getNightlyReport(date?: string) {
  const { data } = await apiClient.get<NightlyReport>("/stays/reports/nightly", {
    params: date ? { date } : undefined,
  });
  return data;
}
