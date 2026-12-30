"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { MerchantStatement } from "@/features/ops/merchants";

export default function MerchantPage() {
  const params = useParams<{ merchantId: string }>();
  const merchantId = Number(params.merchantId);
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/deliveries/merchants">← Merchants</Link>
    {Number.isInteger(merchantId) && merchantId > 0
      ? <MerchantStatement merchantId={merchantId} />
      : <p role="alert">Merchant not found.</p>}
  </main>;
}
