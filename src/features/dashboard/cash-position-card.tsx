"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Coins, Hourglass, TrendingUp } from "lucide-react";
import { getCashPosition } from "@/api/analytics";
import { useCurrency } from "@/hooks/use-currency";
import Link from "next/link";

export function CashPositionCard() {
  const { formatCompact } = useCurrency();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["cash-position"],
    queryFn: getCashPosition,
    refetchInterval: 60_000,
  });

  if (isLoading) {
    return (
      <div role="status" className="grid grid-cols-2 gap-3 md:grid-cols-4 sm:gap-4">
        <span className="sr-only">Loading money snapshot</span>
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-lg bg-brand-background"
          />
        ))}
      </div>
    );
  }

  if (error || !data) return (
    <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      Could not load your money snapshot. No totals are shown until it is available.
      <button type="button" onClick={() => void refetch()} className="min-h-11 px-2 font-semibold underline">
        Retry snapshot
      </button>
    </div>
  );

  const cards = [
    {
      label: "Cash In Today (WAT)",
      value: formatCompact(data.cash_collected_today),
      sub: `Last 7 days: ${formatCompact(data.cash_collected_this_week)}`,
      Icon: Coins,
      color: "text-emerald-700",
    },
    {
      label: "Outstanding",
      value: formatCompact(data.total_outstanding),
      sub: `${data.outstanding_count === undefined ? "" : `${data.outstanding_count} invoice${data.outstanding_count === 1 ? "" : "s"} · `}${data.overdue_count} overdue`,
      Icon: Hourglass,
      color: data.total_outstanding > 0 ? "text-amber-800" : "text-emerald-700",
    },
    {
      label: "Overdue",
      value: formatCompact(data.total_overdue),
      sub: data.overdue_count > 0 ? (
        <Link href="/dashboard/collections" className="font-semibold underline underline-offset-2">
          Review overdue invoices →
        </Link>
      ) : "All clear ✓",
      Icon: AlertTriangle,
      color: data.total_overdue > 0 ? "text-red-700" : "text-emerald-700",
    },
    {
      label: "Expected (7 days)",
      value: formatCompact(data.expected_inflow_7_days),
      sub: `${data.invoices_created_today} invoice${data.invoices_created_today === 1 ? "" : "s"} created today`,
      Icon: TrendingUp,
      color: "text-blue-700",
    },
  ];

  return (
    <section aria-label="Money snapshot" className="grid grid-cols-2 gap-3 md:grid-cols-4 sm:gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="min-w-0 break-words rounded-xl border border-brand-border bg-white p-3 shadow-card sm:p-4"
        >
          <div className="mb-1 flex items-center gap-1.5">
            <card.Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${card.color}`} />
            <span className="text-xs font-medium text-brand-textMuted">
              {card.label}
            </span>
          </div>
          <p className={`text-lg font-bold tabular-nums sm:text-xl ${card.color}`}>
            {card.value}
          </p>
          <p className="mt-1 text-xs text-brand-textMuted">
            {card.sub}
          </p>
        </div>
      ))}
      <details className="col-span-full text-sm text-brand-textMuted">
        <summary className="cursor-pointer">How totals work</summary>
        <p className="mt-2">
          Outstanding covers all dates and includes payments awaiting confirmation. Unpaid storefront checkouts are excluded.
        </p>
      </details>
    </section>
  );
}
