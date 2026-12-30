"use client";

import Link from "next/link";

import { MerchantsList } from "@/features/ops/merchants";

export default function MerchantsPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/deliveries">← Deliveries &amp; cash</Link>
    <div>
      <h1 className="text-2xl font-bold">Merchants</h1>
      <p className="text-sm text-brand-textMuted">Sellers you deliver for. Add their deliveries in bulk and send them a statement of cash collected, your fees and what you owe them.</p>
    </div>
    <MerchantsList />
  </main>;
}
