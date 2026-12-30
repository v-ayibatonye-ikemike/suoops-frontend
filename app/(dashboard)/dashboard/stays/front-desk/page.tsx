"use client";

import { StaysNav } from "@/features/stays/stays-nav";
import { FrontDesk } from "@/features/stays/front-desk";

export default function FrontDeskPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <StaysNav />
    <div>
      <h1 className="text-2xl font-bold">Front desk</h1>
      <p className="text-sm text-brand-textMuted">Today’s arrivals, guests in house and departures. Check guests in and out and book walk-ins.</p>
    </div>
    <FrontDesk />
  </main>;
}
