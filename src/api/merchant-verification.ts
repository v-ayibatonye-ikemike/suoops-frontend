import { apiClient } from "./client";

export interface MerchantVerificationStatus {
  tier: "basic" | "identity" | "business";
  identity_on_file?: boolean;
  identity_expired?: boolean;
  business_payout_pending?: boolean;
  bank_requirement?: "personal" | "corporate" | "business_or_sole_proprietor";
  bank_linked?: boolean;
  business_bank_matches?: boolean;
  can_resubmit_business?: boolean;
  provider_status?: string | null;
  provider_review?: boolean;
  last_provider_update?: string | null;
  payout_frozen_until?: string | null;
  order_limit_naira: number | null;
  held_limit_naira: number | null;
  remaining_collection_kobo?: number | null;
  available: boolean;
  cac_available: boolean;
  business_verified: boolean;
  business_matches: boolean;
  cac_mismatch?: boolean;
  profile_name: string | null;
  profile_business: string | null;
  registered_name: string | null;
  registered_rc?: string | null;
  cac_registry_status?: "active" | "inactive" | "stale" | "missing";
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
  rc_number: string; consent: true; expected_fee_kobo: number; refresh_status?: boolean;
}): Promise<{ verified: boolean; charged_kobo: number; cac_registry_status?: MerchantVerificationStatus["cac_registry_status"] }> {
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

export async function submitBusinessReview(reference: string): Promise<MerchantVerificationStatus> {
  return (await apiClient.post<MerchantVerificationStatus>("/merchant-verification/business-review", {
    reference, consent: true,
  })).data;
}

export function verificationSummary(data: MerchantVerificationStatus): string {
  if (data.cac_mismatch) return "Correct business name";
  if (data.tier === "business") return "Business verified";
  if (data.tier === "identity") return "Identity verified";
  if (data.identity_expired) return "Identity check expired";
  if (data.provider_review) return "Identity submitted · Review required";
  if (data.can_resubmit_business) return "Identity on file · Update business review";
  if (data.identity_on_file) return data.business_verified ? "Identity confirmed · Business review pending" : "Identity confirmed · Seller review pending";
  if (data.status === "review") return "Identity needs review";
  if (data.status === "pending") return data.provider_status === "id_submitted" ? "ID submitted · Processing" : "Identity check in progress";
  if (data.status === "initializing") return "Confirming verification link";
  if (data.status === "approved") return "Details changed · Review required";
  if (data.status === "rejected") return "Verification not approved";
  if (data.status === "cancelled" || data.status === "expired") return `Verification link ${data.status}`;
  return data.business_payout_pending ? "CAC confirmed · Complete verification" : "Basic";
}

export async function cancelMerchantIdentity(): Promise<MerchantVerificationStatus> {
  return (await apiClient.post<MerchantVerificationStatus>("/merchant-verification/cancel")).data;
}
