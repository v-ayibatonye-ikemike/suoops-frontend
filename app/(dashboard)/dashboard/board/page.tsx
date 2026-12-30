"use client";

import Link from "next/link";

import { ProductionBoard } from "@/features/ops/production-board";

export default function BoardPage() {
  return <main className="mx-auto max-w-5xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront/orders">← Customer orders</Link>
    <div>
      <h1 className="text-2xl font-bold">Production board</h1>
      <p className="text-sm text-brand-textMuted">Every job you&apos;re making, by due date. Move each one along as you work, and see what&apos;s at risk before it&apos;s late.</p>
    </div>
    <ProductionBoard />
  </main>;
}
