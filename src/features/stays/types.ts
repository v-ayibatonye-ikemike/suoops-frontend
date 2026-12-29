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
  nightly: { date: string; price: string; weekend: boolean }[];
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
}
