import { apiClient } from "./client";

export interface StorefrontRequest {
  id: number;
  customer_name: string;
  customer_phone: string | null;
  customer_email: string | null;
  delivery_address?: string | null;
  has_photo?: boolean;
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
