/** Shapes from the Stays API (money is a naira decimal string, dates are Lagos `YYYY-MM-DD`). */

export type StayState = "held" | "awaiting_confirmation" | "secured" | "expired" | "cancelled";
export type CautionStatus = "held" | "refunded" | "partly_refunded" | "kept";
export type StayPaymentStatus = "not_invoiced" | "unpaid" | "awaiting_confirmation" | "deposit_paid" | "paid";

/** `product.stay` on the public store payload. */
export interface PublicStayInfo {
  nightly_price: string;
  weekend_price: string | null;
  units_available: number;
  min_nights: number;
  max_nights: number | null;
  max_guests: number | null;
  check_in_time: string;
  check_out_time: string;
  cleaning_fee: string | null;
  caution_fee: string | null;
  house_rules: string | null;
  /** Long-stay discounts, deposit terms and the ID check (older API responses omit them). */
  long_stay_discounts?: LongStayDiscount[];
  deposit_percent?: number | null;
  balance_due_hours?: number | null;
  requires_id?: boolean;
}

export interface PublicStayCalendar extends PublicStayInfo {
  product_id: number;
  timezone: string;
  from: string;
  to: string;
  unavailable_dates: string[];
}

export interface StayQuote {
  product_id: number;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  units: number;
  nightly: { date: string; price: string; weekend: boolean; rule?: string }[];
  weekday_nights: number;
  weekend_nights: number;
  nights_total: string;
  cleaning_fee: string | null;
  caution_fee: string | null;
  total: string;
  total_kobo: number;
  check_in_time: string;
  check_out_time: string;
  available: boolean;
  /** Nights before the long-stay discount (equal to `nights_total` without one). */
  nights_subtotal?: string;
  long_stay_discount?: { percent: number; min_nights: number; amount: string } | null;
  deposit_percent?: number | null;
  deposit_due?: string | null;
  balance_due?: string | null;
  balance_due_at?: string | null;
}

export interface CalendarSource {
  id: number;
  product_id: number;
  label: string | null;
  url: string;
  last_synced_at: string | null;
  last_error: string | null;
  event_count: number;
}

export interface StayUnit {
  product_id: number;
  name: string;
  is_active: boolean;
  nightly_price: string;
  units_available: number;
  ical_export_url: string | null;
  calendar_sources: CalendarSource[];
}

export interface StayBooking {
  id: number;
  product_id: number;
  unit_name: string;
  request_id: number | null;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  units: number;
  state: StayState;
  payment_status: StayPaymentStatus;
  source: "store" | "seller";
  invoice_id: string | null;
  nights_total: string | null;
  cleaning_fee: string | null;
  caution_fee: string | null;
  caution_status: CautionStatus | null;
  caution_deducted: string | null;
  caution_reason: string | null;
  /** Paid after the hold lapsed while someone else took the nights. */
  overbooked?: boolean;
  hold_expires_at: string | null;
  created_at: string;
  guest_name: string | null;
  guest_phone: string | null;
  guest_email: string | null;
  checked_in_at?: string | null;
  checked_out_at?: string | null;
  id_check?: IdCheck | null;
  balance?: StayBalance | null;
  suggested_deposit?: string | null;
  extra_invoice_ids?: string[];
  /** Added by the hotel endpoints (and calendar/today/booking). */
  rooms?: { id: number; name: string; status: RoomStatus }[];
  flags?: GuestFlag[];
  overdue_checkout?: boolean;
}

export type IdStatus = "required" | "submitted" | "approved" | "rejected";
export interface IdCheck {
  status: IdStatus;
  uploaded_at?: string | null;
  note: string | null;
}

export type BalanceStatus = "deposit_unpaid" | "not_sent" | "due" | "overdue" | "paid" | "waived";
export interface StayBalance {
  status: BalanceStatus;
  amount: string;
  deposit?: string;
  due_at: string | null;
  invoice_id?: string | null;
}

export type RoomStatus = "dirty" | "cleaning" | "clean" | "ready" | "out_of_order";

export interface StayRoom {
  id: number;
  product_id: number;
  name: string;
  status: RoomStatus;
  status_label: string;
  sort_order: number;
  out_of_order_reason: string | null;
  out_of_order_from: string | null;
  out_of_order_until: string | null;
  /** An out-of-order period that starts later: the room is usable until then. */
  out_of_order_planned?: boolean;
  status_updated_at: string | null;
  occupant: { booking_id: number; guest_name: string; check_out: string; checked_in: boolean } | null;
}

export interface RoomBoard {
  date: string;
  units: { product_id: number; name: string; units_available: number }[];
  rooms: StayRoom[];
  counts: Partial<Record<RoomStatus, number>>;
}

export interface HousekeepingTask {
  id: number;
  product_id: number;
  unit_name: string;
  room_id: number | null;
  room_name: string | null;
  booking_id: number | null;
  status: "open" | "done";
  created_at: string | null;
  done_at: string | null;
}

export type FlagReason = "late_checkout" | "damage" | "noise" | "unpaid" | "other";
export interface GuestFlag {
  id: number;
  booking_id: number | null;
  guest_name: string | null;
  reason: FlagReason;
  note: string | null;
  created_at: string | null;
}

export interface FrontDesk {
  date: string;
  arrivals: StayBooking[];
  in_house: StayBooking[];
  departures: StayBooking[];
  room_counts: Partial<Record<RoomStatus, number>>;
  has_rooms: boolean;
}

export interface PriceRule {
  label?: string | null;
  start_date: string;
  end_date: string;
  nightly_price: string;
  weekend_price?: string | null;
}

export interface LongStayDiscount {
  min_nights: number;
  percent: number;
}

export interface UnitSettings {
  product_id: number;
  price_rules: PriceRule[];
  long_stay_discounts: LongStayDiscount[];
  deposit_percent: number | null;
  balance_due_hours: number;
  require_guest_id: boolean;
}

export type IdType = "nin" | "passport" | "drivers_licence" | "voters_card" | "other";

export interface RegisterEntry {
  id: number;
  booking_id: number | null;
  product_id: number | null;
  room_id: number | null;
  full_name: string;
  phone: string | null;
  id_type: IdType;
  id_number: string | null;
  has_id_photo: boolean;
  nationality: string | null;
  arriving_from: string | null;
  next_destination: string | null;
  guests_count: number;
  arrival_date: string;
  departure_date: string | null;
  signature_name: string | null;
  consent_at: string | null;
  created_at: string | null;
}

export interface NightlyReport {
  date: string;
  occupied: number;
  sellable: number;
  occupancy_percent: number;
  arrivals: number;
  departures: number;
  room_revenue: string;
  outstanding_total: string;
  outstanding: { booking_id: number; guest_name: string | null; unit_name: string | null; amount: string }[];
  out_of_order: { room_id: number; name: string; unit_name: string | null; reason: string | null }[];
}

export interface StayBlock {
  id: number;
  product_id: number;
  start_date: string;
  end_date: string;
  note: string | null;
  units: number | null;
  kind: "blocked" | "external";
  source_id: number | null;
  source_label?: string | null;
}

export interface StayCalendarUnit {
  product_id: number;
  name: string;
  units_available: number;
  full_dates: string[];
  booked_units_by_date: Record<string, number>;
}

export interface StayCalendar {
  start: string;
  end: string;
  units: StayCalendarUnit[];
  bookings: StayBooking[];
  blocks: StayBlock[];
}

export interface StayToday {
  date: string;
  arrivals: StayBooking[];
  departures: StayBooking[];
}

/** `stay` on `GET /public/orders/{token}`. */
export interface TrackingStay {
  unit_name: string;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  units: number;
  state: StayState;
  overbooked?: boolean;
  hold_expires_at: string | null;
  check_in_time: string | null;
  check_out_time: string | null;
  house_rules: string | null;
  caution_fee: string | null;
  caution_status: CautionStatus | null;
  address: string | null;
  directions: string | null;
  id_check?: IdCheck | null;
  balance?: { status: BalanceStatus; amount: string; due_at: string | null } | null;
}
