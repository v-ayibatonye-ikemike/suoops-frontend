import { apiClient } from "./client";

export interface MerchantVerificationStatus {
  tier: "basic" | "identity" | "business";
  order_limit_naira: number | null;
  held_limit_naira: number | null;
  available: boolean;
  cac_available: boolean;
  business_verified: boolean;
  business_matches: boolean;
  cac_mismatch?: boolean;
  profile_name: string | null;
  profile_business: string | null;
  registered_name: string | null;
  cac_fee_kobo: number;
  identity_fee_kobo: number;
  status: string;
  reference: string | null;
  eligible: boolean;
  crypto_available: boolean;
  reserved_kobo: number;
  charged_kobo: number;
  verification_url: string | null;
  message: string;
}

export async function getMerchantVerification(): Promise<MerchantVerificationStatus> {
  return (await apiClient.get<MerchantVerificationStatus>("/merchant-verification")).data;
}

export async function verifyMerchantCAC(data: {
  rc_number: string; consent: true; expected_fee_kobo: number;
}): Promise<{ verified: boolean; charged_kobo: number }> {
  return (await apiClient.post("/merchant-verification/cac", data)).data;
}

export async function startMerchantIdentity(data: {
  identity_only?: boolean;
  first_name: string; last_name: string; reference: string; consent: true; expected_fee_kobo: number;
}): Promise<MerchantVerificationStatus> {
  return (await apiClient.post<MerchantVerificationStatus>("/merchant-verification/start", data)).data;
}

export async function refreshMerchantIdentity(): Promise<MerchantVerificationStatus> {
  return (await apiClient.post<MerchantVerificationStatus>("/merchant-verification/refresh")).data;
}

export async function cancelMerchantIdentity(): Promise<MerchantVerificationStatus> {
  return (await apiClient.post<MerchantVerificationStatus>("/merchant-verification/cancel")).data;
}
