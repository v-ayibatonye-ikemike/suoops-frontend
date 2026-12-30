"use client";

import { StaysNav } from "@/features/stays/stays-nav";
import { UnitSettingsList } from "@/features/stays/unit-settings";

export default function StayUnitsPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <StaysNav />
    <div>
      <h1 className="text-2xl font-bold">Prices &amp; rooms</h1>
      <p className="text-sm text-brand-textMuted">Room numbers, seasonal prices, long-stay discounts, deposits and the guest ID check.</p>
    </div>
    <UnitSettingsList />
  </main>;
}
