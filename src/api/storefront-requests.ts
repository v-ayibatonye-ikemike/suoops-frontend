import { apiClient } from "./client";

export interface StorefrontRequest {
  id: number;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  delivery_address?: string | null;
  has_photo?: boolean;
  fulfilment_method?: "pickup" | "delivery" | null;
  needed_by?: string | null;
  amount: string;
  created_at: string;
  lines: Array<{ description: string; product_id: number | null; quantity: number; unit_price: number }>;
}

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
  stage: string;
  stage_label: string;
  invoice_id: string;
  invoice_status: string;
  amount: string;
  lines: { description: string; quantity: number }[];
  tracking_url: string | null;
  next_statuses: { status: string; label: string }[];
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
