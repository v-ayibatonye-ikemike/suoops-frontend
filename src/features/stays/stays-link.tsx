"use client";

import Link from "next/link";
import { BedDouble } from "lucide-react";

import { visibleTools } from "@/features/business-niche/menu-tools";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";

/** Shortcut to the Stays calendar, shown only to businesses that take stay bookings. */
export function StaysLink() {
  const { data: usage } = useFeatureUsage();
  if (!visibleTools(usage).stays) return null;
  return (
    <Link href="/dashboard/stays" className="flex min-h-12 items-center gap-3 rounded-2xl border border-brand-border bg-white p-4 font-semibold hover:bg-emerald-50">
      <BedDouble aria-hidden className="h-5 w-5 text-brand-jadeText" />
      <span>Stays calendar<span className="block text-sm font-normal text-brand-textMuted">Check-ins, free nights and caution fees</span></span>
    </Link>
  );
}
