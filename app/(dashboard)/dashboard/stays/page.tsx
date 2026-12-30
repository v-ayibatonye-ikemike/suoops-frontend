"use client";

import Link from "next/link";

import { StaysDashboard } from "@/features/stays/stays-dashboard";
import { StaysNav } from "@/features/stays/stays-nav";

export default function StaysPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront/orders">← Customer orders</Link>
    <StaysNav />
    <div>
      <h1 className="text-2xl font-bold">Stays</h1>
      <p className="text-sm text-brand-textMuted">Your apartments and rooms: who is checking in, which nights are free, and caution fees to settle.</p>
    </div>
    <StaysDashboard />
  </main>;
}
