"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { getAnalyticsDashboard } from "@/api/analytics";
import { InsightsOverview } from "@/features/analytics/insights-overview";
import { InsightReports } from "@/features/analytics/insight-reports";
import { ExportReport } from "@/features/analytics/export-report";
import { useCurrencyStore, type Currency } from "@/stores/currency-store";
import { useCurrency } from "@/hooks/use-currency";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import AnalyticsLoading from "./loading";

const periods = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "1y": "Last year",
  all: "All time",
};

export default function AnalyticsPage() {
  const { activeStep, complete } = useBusinessWorkflow();
  const [period, setPeriod] = useState<keyof typeof periods>("30d");
  const [report, setReport] = useState<string | null>(null);
  const currency = useCurrencyStore((s) => s.currency);
  const setCurrency = useCurrencyStore((s) => s.setCurrency);
  const { rateDescription, refreshRate, isRefreshing } = useCurrency();
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["analytics", period, currency],
    queryFn: async () => {
      const result = await getAnalyticsDashboard(period, currency);
      if (!Array.isArray(result?.monthly_trends) || ![
        result.aging?.total_outstanding, result.revenue?.paid_revenue,
        result.revenue?.overdue_revenue, result.invoices?.paid_invoices,
        result.invoices?.total_invoices, result.customers?.active_customers,
        result.customers?.new_customers,
      ].every(Number.isFinite)) throw new Error("Incomplete insights report");
      return result;
    },
    staleTime: 60_000,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 text-brand-text sm:px-6 lg:py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Insights</h1>
          <p className="mt-1 text-sm text-slate-600">Choose a period and currency to review your business records.</p>
        </div>
        {data && !error && <ExportReport key={`${period}-${currency}`} data={data} />}
        <Link href="/dashboard/analytics/share"
          className="flex min-h-11 items-center rounded-xl border border-brand-border bg-white px-4 text-sm font-semibold text-brand-jadeText">
          Share your results
        </Link>
        <div className="flex w-full flex-wrap gap-2 text-sm font-semibold lg:ml-auto lg:w-auto">
          <select aria-label="Insights period" value={period}
            onChange={(e) => setPeriod(e.target.value as keyof typeof periods)}
            className="min-h-11 grow rounded-xl border border-brand-border bg-white px-3">
            {Object.entries(periods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select aria-label="Insights currency" value={currency}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className="min-h-11 rounded-xl border border-brand-border bg-white px-3">
            <option value="NGN">₦ NGN</option>
            <option value="USD">$ USD</option>
          </select>
          {currency === "USD" && rateDescription && (
            <button type="button" onClick={refreshRate} disabled={isRefreshing}
              title="Click to refresh exchange rate"
              className="flex min-h-11 items-center gap-2 text-xs text-brand-jadeText underline">
              <RefreshCw aria-hidden size={16} />
              {isRefreshing ? "Refreshing…" : `Live: ${rateDescription}`}
            </button>
          )}
        </div>
      </header>
      {isLoading && <AnalyticsLoading />}
      {error && (
        <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-900">
          <p role="alert">Failed to load analytics data. Please try again.</p>
          <button type="button" disabled={isFetching} onClick={() => void refetch()}
            className="min-h-11 font-semibold underline">Retry insights</button>
        </div>
      )}
      {data && !error && (
        <>
          <InsightsOverview data={data} periodLabel={periods[period]} currency={currency}
            onCustomers={() => setReport("customer")} />
          {activeStep === "review-insights" && !isFetching && (
            <button type="button" onClick={() => complete("review-insights")}
              className="min-h-11 font-semibold text-brand-jadeText underline">I reviewed these insights</button>
          )}
          <InsightReports data={data} period={period} currency={currency} open={report} setOpen={setReport} />
        </>
      )}
    </div>
  );
}
