import Link from "next/link";
import { ArrowUpRight, Clock3, Lightbulb } from "lucide-react";
import type { AnalyticsDashboard } from "@/api/analytics";
import type { Currency } from "@/stores/currency-store";

interface Props {
  data: AnalyticsDashboard;
  periodLabel: string;
  currency: Currency;
  onCustomers: () => void;
}

export function InsightsOverview({ data, periodLabel, currency, onCustomers }: Props) {
  const { revenue, invoices, aging, customers, monthly_trends: trends } = data;
  const money = new Intl.NumberFormat("en-US", {
    style: "currency", currency, currencyDisplay: "narrowSymbol", minimumFractionDigits: 0,
  }).format;
  const growth = revenue.growth_rate;
  const latest = trends.at(-1);
  const max = Math.max(1, ...trends.map(t => t.revenue));
  const confirmation = invoices.awaiting_confirmation;
  const showCustomers = !confirmation && invoices.total_invoices > 0 &&
    customers.active_customers > 0 && customers.repeat_customer_rate > 0;
  const insight = confirmation > 0
    ? `${confirmation} ${confirmation === 1 ? "payment needs" : "payments need"} confirmation. Check your records before following up.`
    : invoices.total_invoices === 0
      ? "No invoices this period. Record a sale or send your first invoice."
      : showCustomers
        ? `${customers.repeat_customer_rate.toFixed(1)}% repeat customer rate. Review your top customers and thank returning buyers.`
        : `${invoices.paid_invoices} of ${invoices.total_invoices} invoices paid. ${invoices.pending_invoices ? "Check pending invoices for upcoming due dates." : "Review your invoice history."}`;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <section aria-label="Payment summary" className="min-w-0 rounded-3xl bg-[#064532] p-5 text-white tabular-nums [overflow-wrap:anywhere] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <h2 className="font-semibold">Money received</h2>
          <span className="rounded-full bg-white/10 px-3 py-1">{periodLabel}</span>
        </div>
        <p className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">{money(revenue.paid_revenue)}</p>
        {data.period !== "all" && Number.isFinite(growth) && (
          <p className="mt-2 text-sm text-emerald-100">
            {growth > 0 ? "+" : ""}{growth.toFixed(1)}% vs previous period
          </p>
        )}
        {trends.length > 1 && (
          <figure className="mt-5">
            <div className="flex h-12 items-end gap-1" aria-hidden>
              {trends.map(t => <span key={t.month} className="flex-1 rounded-t bg-emerald-300"
                style={{ height: `${100 * Math.max(0, t.revenue) / max}%` }} />)}
            </div>
            <figcaption className="mt-1 flex justify-between gap-2 text-xs text-emerald-100">
              <span>{trends[0].month}</span>Monthly revenue<span>{latest?.month}</span>
            </figcaption>
          </figure>
        )}
        <dl className="mt-5 flex flex-wrap gap-4 border-t border-white/25 pt-4 text-sm">
          <div className="flex-1 basis-28">
            <dt className="text-emerald-100">Outstanding</dt>
            <dd className="mt-1 text-xl font-semibold">{money(aging.total_outstanding)}</dd>
          </div>
          {latest && Number.isFinite(latest.expenses) && (
            <div className="flex-1 basis-28">
              <dt className="text-emerald-100">Expenses · {latest.month}</dt>
              <dd className="mt-1 text-xl font-semibold">{money(latest.expenses)}</dd>
            </div>
          )}
        </dl>
      </section>
      <section aria-labelledby="next-actions" className="min-w-0 self-center">
        <h2 id="next-actions" className="mb-3 text-lg font-bold">What to do next</h2>
        <div className="divide-y divide-brand-border rounded-2xl border border-brand-border bg-white">
          {revenue.overdue_revenue > 0 && (
            <Link href="/dashboard/collections" className="flex items-center gap-3 rounded-2xl p-5 hover:bg-amber-50">
              <Clock3 aria-hidden className="shrink-0 text-amber-800" />
              <span className="grow [overflow-wrap:anywhere]">
                <strong className="block">{money(revenue.overdue_revenue)} overdue</strong>
                <span className="text-sm text-brand-jadeText underline">Review and send reminders</span>
              </span>
              <ArrowUpRight aria-hidden className="shrink-0" />
            </Link>
          )}
          <div className="flex gap-3 px-5 pb-2 pt-5 text-sm">
            <Lightbulb aria-hidden className="shrink-0 text-brand-jadeText" />
            <div>
              <p className="leading-6">{insight}</p>
              {!showCustomers
                ? <Link href="/dashboard/invoices" className="inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline">View invoices</Link>
                : <a href="#customer-report" onClick={onCustomers} className="inline-flex min-h-11 items-center font-semibold text-brand-jadeText underline">See customer report</a>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
