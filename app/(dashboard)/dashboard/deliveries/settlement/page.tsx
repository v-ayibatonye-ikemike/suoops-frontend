"use client";

import Link from "next/link";

import { SettlementView } from "@/features/ops/settlement";

export default function SettlementPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/deliveries">← Deliveries &amp; cash</Link>
    <div>
      <h1 className="text-2xl font-bold">Rider cash</h1>
      <p className="text-sm text-brand-textMuted">What each rider should have collected, what they collected and what they&apos;ve handed over. Transfers are assumed to have gone to your account.</p>
    </div>
    <SettlementView />
  </main>;
}
