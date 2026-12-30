import { apiClient } from "./client";
import type { SellerAppointment } from "./appointments";

export interface StorefrontRequest {
  id: number;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  delivery_address?: string | null;
  /** Contact and full address stay hidden until the request is invoiced or declined. */
  has_phone?: boolean;
  has_email?: boolean;
  delivery_area?: string | null;
  has_photo?: boolean;
  fulfilment_method?: "pickup" | "delivery" | null;
  needed_by?: string | null;
  duration_minutes?: number | null;
  amount: string;
  created_at: string;
  lines: Array<{ description: string; product_id: number | null; quantity: number; unit_price: number }>;
  tracking_url?: string | null;
  /** "seller" when the business logged the order from a DM or call. */
  source?: "store" | "seller";
  notes?: string | null;
  pickup_address?: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  rider_url?: string | null;
  rider_location?: RiderLocation | null;
  /** Fee-free draft invoice built from the request; issuing it charges fee_kobo from the wallet. */
  draft_invoice?: DraftInvoice | null;
  /** Unissued requests expire (and their draft is deleted) at this time. */
  expires_at?: string | null;
}

export interface DraftInvoice {
  amount: string;
  lines: Array<{ description: string; product_id: number | null; quantity: number; unit_price: number }>;
  fee_kobo: number;
}

export interface RiderLocation { lat: number; lng: number; updated_at: string }

const path = "/inventory/storefront/requests";
export const requestKey = ["storefront-requests"] as const;
export const requestLimit = 20;

export async function getRequestPhoto(id: number) {
  const { data } = await apiClient.get<{ reference_photo: string }>(`${path}/${id}/photo`);
  return data.reference_photo;
}

export async function getRequests(offset: number) {
  const { data } = await apiClient.get<{ items: StorefrontRequest[]; total: number }>(path, {
    params: { offset, limit: requestLimit },
  });
  return data;
}

/** Issues and sends the draft invoice; the server rejects it if the fee changed since review. */
export async function issueDraftInvoice(id: number, expectedFeeKobo: number) {
  const { data } = await apiClient.post<{ invoice_id: string }>(`${path}/${id}/issue`, { expected_fee_kobo: expectedFeeKobo });
  return data;
}

/** One request still waiting for its invoice (404 once invoiced or dismissed). */
export async function getRequest(id: number) {
  return (await apiClient.get<StorefrontRequest>(`${path}/${id}`)).data;
}

export async function dismissRequest(id: number) {
  await apiClient.delete(`${path}/${id}`);
}

export interface ActiveOrder {
  id: number;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  delivery_address: string | null;
  fulfilment_method: "pickup" | "delivery" | null;
  needed_by: string | null;
  duration_minutes?: number | null;
  stage: string;
  stage_label: string;
  invoice_id: string;
  invoice_status: string;
  amount: string;
  lines: { description: string; quantity: number }[];
  tracking_url: string | null;
  next_statuses: { status: string; label: string }[];
  deposit_amount?: string | null;
  balance_due?: string | null;
  balance_invoice_id?: string | null;
  can_send_balance?: boolean;
  /** Time-slot bookings only: did the customer confirm after the reminder? */
  appointment?: SellerAppointment | null;
  /** Cash on delivery the rider hasn't confirmed collecting yet. */
  cod_pending?: boolean;
  cod_amount?: string | null;
  /** "seller" when the business logged the order from a DM or call. */
  source?: "store" | "seller";
  notes?: string | null;
  pickup_address?: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  rider_url?: string | null;
  rider_location?: RiderLocation | null;
}

export interface MeasurementEntry { name: string; value: string }

export const measurementsKey = (requestId: number) => ["storefront-measurements", requestId] as const;

export async function getMeasurements(requestId: number) {
  const { data } = await apiClient.get<{ entries: MeasurementEntry[]; updated_at: string | null }>(
    `${path}/${requestId}/measurements`,
  );
  return data;
}

export async function saveMeasurements(requestId: number, entries: MeasurementEntry[]) {
  const { data } = await apiClient.put<{ entries: MeasurementEntry[] }>(`${path}/${requestId}/measurements`, { entries });
  return data;
}

/** The server computes the balance; the amount here only satisfies the request shape. */
export async function sendBalanceInvoice(order: ActiveOrder) {
  const { data } = await apiClient.post<{ invoice_id: string }>("/invoices/", {
    invoice_type: "revenue", currency: "NGN", storefront_request_id: order.id, request_balance: true,
    amount: Number(order.balance_due ?? 0) || 1, customer_name: order.customer_name,
    customer_phone: order.customer_phone || undefined, customer_email: order.customer_email || undefined,
  });
  return data;
}

export interface ScheduleDay {
  date: string;
  overdue: boolean;
  orders: number;
  items: { description: string; quantity: number }[];
}

export const activeOrdersKey = ["storefront-active-orders"] as const;

export async function getActiveOrders(offset: number) {
  const { data } = await apiClient.get<{ items: ActiveOrder[]; total: number }>(`${path}/active`, {
    params: { offset, limit: requestLimit },
  });
  return data;
}

export async function getOrderSchedule() {
  const { data } = await apiClient.get<{ days: ScheduleDay[] }>(`${path}/schedule`);
  return data.days;
}

export async function updateOrderProgress(id: number, status: string) {
  const { data } = await apiClient.post<ActiveOrder>(`${path}/${id}/progress`, { status });
  return data;
}

export interface TopCustomer {
  name: string;
  phone: string | null;
  email: string | null;
  orders: number;
  total: string;
  last_paid_at: string | null;
}

export async function getTopCustomers() {
  const { data } = await apiClient.get<{ days: number; store_link: string | null; customers: TopCustomer[] }>(
    "/inventory/storefront/top-customers",
  );
  return data;
}

export interface LogOrderItem { product_id?: number | null; description?: string | null; quantity: number; unit_price: string }

export interface LogOrderInput {
  customer_name: string;
  customer_phone?: string | null;
  customer_email?: string | null;
  items: LogOrderItem[];
  fulfilment_method?: "pickup" | "delivery" | null;
  delivery_address?: string | null;
  pickup_address?: string | null;
  needed_by?: string | null;
  duration_minutes?: number | null;
  notes?: string | null;
  rider_name?: string | null;
  rider_phone?: string | null;
  /** Stays only: dates are `YYYY-MM-DD`; nights run [check_in, check_out). */
  check_in?: string | null;
  check_out?: string | null;
  guests?: number | null;
  /** Stays only: true = the guest already paid; the invoice is sent and marked paid via `paid_via`. */
  confirmed?: boolean;
  /** Stays: how the guest already paid (only with ``confirmed``); the invoice is sent and marked paid. */
  paid_via?: "cash" | "transfer" | "pos" | null;
}

export async function logOrder(input: LogOrderInput) {
  const { data } = await apiClient.post<StorefrontRequest & { warnings: string[] }>(`${path}/log`, input);
  return data;
}

export interface OrderDraft {
  customer_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  items: { product_id: number | null; description: string; quantity: number; unit_price: string | null }[];
  /** "YYYY-MM-DDTHH:MM" in Lagos time. */
  needed_by_local: string | null;
  fulfilment_method: "pickup" | "delivery" | null;
  delivery_address: string | null;
  pickup_address: string | null;
  notes: string | null;
}

export async function draftOrderFromChat(text: string) {
  const { data } = await apiClient.post<{ draft: OrderDraft; ai_generated: boolean; notice: string | null; warnings: string[] }>(
    `${path}/draft-from-chat`, { text },
  );
  return data;
}

export interface RiderLink { rider_url: string; share_url: string; rider_name: string | null; rider_phone: string | null }

export async function createRiderLink(id: number, body: { rider_name?: string | null; rider_phone?: string | null; regenerate?: boolean }) {
  const { data } = await apiClient.post<RiderLink>(`${path}/${id}/rider-link`, body);
  return data;
}

export async function revokeRiderLink(id: number) {
  await apiClient.delete(`${path}/${id}/rider-link`);
}

export interface Rider { name: string; phone: string | null }

export async function getRecentRiders() {
  const { data } = await apiClient.get<{ riders: Rider[] }>("/inventory/storefront/riders");
  return data.riders;
}
