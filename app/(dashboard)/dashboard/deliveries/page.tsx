"use client";

import Link from "next/link";

import { DeliveriesList } from "@/features/ops/deliveries";

export default function DeliveriesPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront/orders">← Customer orders</Link>
    <div>
      <h1 className="text-2xl font-bold">Deliveries &amp; cash</h1>
      <p className="text-sm text-brand-textMuted">Set cash on delivery and delivery codes. Your rider confirms what they collected on their delivery link.</p>
    </div>
    <nav aria-label="Deliveries" className="flex flex-wrap gap-2 text-sm">
      <Link href="/dashboard/deliveries/settlement" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 font-semibold">Rider cash today</Link>
      <Link href="/dashboard/deliveries/merchants" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 font-semibold">Merchants &amp; statements</Link>
    </nav>
    <DeliveriesList />
  </main>;
}
