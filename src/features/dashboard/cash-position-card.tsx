"use client";

import Link from "next/link";
import { useCurrency } from "@/hooks/use-currency";
import { useCashPosition } from "./home/use-home-data";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** One compact row: cash in today, owed to you, and this week. */
export function CashPositionCard() {
  const { formatCompact } = useCurrency();
  const { data, isLoading, error, refetch } = useCashPosition();

  if (isLoading) {
    return (
      <div role="status" className="grid grid-cols-3 gap-2 sm:gap-3">
        <span className="sr-only">Loading money snapshot</span>
        {[0, 1, 2].map((i) => <div key={i} className="h-[5.5rem] animate-pulse rounded-xl bg-brand-background" />)}
      </div>
    );
  }

  if (error || !data) return (
    <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      Could not load your money snapshot. No totals are shown until it is available.
      <button type="button" onClick={() => void refetch()} className="min-h-11 px-2 font-semibold underline">
        Retry snapshot
      </button>
    </div>
  );

  const owedSub = `${data.outstanding_count === undefined ? "" : `${plural(data.outstanding_count, "invoice")} · `}${data.overdue_count} overdue`;
  const tiles = [
    {
      label: "Cash in today",
      value: formatCompact(data.cash_collected_today),
      sub: `${plural(data.invoices_created_today, "invoice")} created today`,
      color: "text-emerald-700",
    },
    {
      label: "Owed to you",
      value: formatCompact(data.total_outstanding),
      sub: data.overdue_count > 0
        ? <Link href="/dashboard/collections" className="font-semibold text-red-700 underline underline-offset-2">{owedSub}</Link>
        : owedSub,
      color: data.total_overdue > 0 ? "text-red-700" : data.total_outstanding > 0 ? "text-amber-800" : "text-emerald-700",
    },
    {
      label: "This week",
      value: formatCompact(data.cash_collected_this_week),
      sub: "Cash in, last 7 days",
      color: "text-brand-text",
    },
  ];

  return (
    <section aria-label="Money snapshot">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="min-w-0 break-words rounded-xl border border-brand-border bg-white p-2.5 sm:p-4">
            <p className="text-[11px] font-medium leading-tight text-brand-textMuted sm:text-xs">{tile.label}</p>
            <p className={`mt-1 truncate text-base font-bold tabular-nums sm:text-xl ${tile.color}`}>{tile.value}</p>
            <p className="mt-0.5 text-[11px] leading-tight text-brand-textMuted sm:text-xs">{tile.sub}</p>
          </div>
        ))}
      </div>
      <details className="mt-1 text-xs text-brand-textMuted">
        <summary className="inline-flex min-h-9 cursor-pointer items-center">How totals work</summary>
        <p className="mt-1">
          Times are Nigerian time (WAT). Owed to you covers all dates and includes payments awaiting confirmation. Unpaid storefront checkouts are excluded.
        </p>
      </details>
    </section>
  );
}
