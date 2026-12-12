import { apiClient } from "./client";

export interface MerchantVerificationStatus {
  available: boolean;
  cac_available: boolean;
  business_verified: boolean;
  registered_name: string | null;
  cac_fee_kobo: number;
  identity_fee_kobo: number;
  status: string;
  reference: string | null;
  eligible: boolean;
  international_payments?: {
    ready: boolean;
    available: boolean;
    state: "paused" | "provider_configuration_required" | "provider_approval_required"
      | "identity_activation_required" | "ready";
    message: string;
  };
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
