import Link from "next/link";
import { ChartLine, ChevronDown, FileText, Package, Store, Users, Wallet, ChartPie } from "lucide-react";
import type { AnalyticsDashboard, getAnalyticsDashboard } from "@/api/analytics";
import type { Currency } from "@/stores/currency-store";
import { InventorySummaryCards } from "@/features/inventory/inventory-summary";
import { AgingReportCard } from "./aging-report-card";
import { BusinessSnapshotCard } from "./business-snapshot-card";
import { ConversionFunnelCard } from "./conversion-funnel-card";
import { CustomerMetricsCard } from "./customer-metrics-card";
import { InvoiceMetricsCard } from "./invoice-metrics-card";
import { MonthlyTrendsChart } from "./monthly-trends-chart";
import { RevenueCards } from "./revenue-cards";
import { StorefrontInsightsCard } from "./storefront-insights-card";
import { TopCustomersCard } from "./top-customers-card";

interface Props {
  data: AnalyticsDashboard;
  currency: Currency;
  period: NonNullable<Parameters<typeof getAnalyticsDashboard>[0]>;
  open: string | null;
  setOpen: (id: string | null) => void;
}

export function InsightReports({ data, currency, period, open, setOpen }: Props) {
  const reports = [
    {
      id: "revenue", icon: Wallet, title: "Revenue & outstanding",
      hint: "Paid, pending, overdue and age of unpaid invoices",
      content: <>
        <RevenueCards metrics={data.revenue} currency={currency} />
        <AgingReportCard aging={data.aging} currency={currency} />
      </>,
    },
    {
      id: "monthly", icon: ChartLine, title: "Monthly trends",
      hint: "Revenue, expenses and profit",
      content: <>
        <MonthlyTrendsChart trends={data.monthly_trends} currency={currency} />
        <Link href="/dashboard/expenses">Review expenses</Link>
      </>,
    },
    {
      id: "invoice", icon: FileText, title: "Invoices & conversion",
      hint: `${data.invoices.paid_invoices} paid of ${data.invoices.total_invoices} created`,
      content: <div className="grid gap-4 md:grid-cols-2">
        <InvoiceMetricsCard metrics={data.invoices} />
        <ConversionFunnelCard period={period} />
      </div>,
    },
    {
      id: "customer", icon: Users, title: "Customers",
      hint: `${data.customers.active_customers} active · ${data.customers.new_customers} new`,
      content: <>
        <CustomerMetricsCard metrics={data.customers} />
        <TopCustomersCard period={period} currency={currency} />
      </>,
    },
    {
      id: "product", icon: Package, title: "Products & inventory",
      hint: "Current stock value, low stock and unavailable items",
      content: <>
        <InventorySummaryCards />
        <div className="flex flex-wrap gap-x-6">
          <Link href="/dashboard/inventory">View products</Link>
          <Link href="/dashboard/inventory?stock=low">Review low stock</Link>
          <Link href="/dashboard/inventory?stock=out">Review out of stock</Link>
        </div>
      </>,
    },
    {
      id: "storefront", icon: Store, title: "Storefront",
      hint: "Views, orders, ratings and best-selling products",
      content: <StorefrontInsightsCard period={period} currency={currency} />,
    },
    {
      id: "snapshot", icon: ChartPie, title: "Shareable business snapshot",
      hint: "Business score and payment reliability",
      content: <BusinessSnapshotCard />,
    },
  ];

  return (
    <section aria-labelledby="report-title">
      <h2 id="report-title" className="mb-3 text-lg font-bold">Explore reports</h2>
      <div className="divide-y divide-brand-border rounded-2xl border border-brand-border bg-white">
        {reports.map(({ id, icon: Icon, title, hint, content }) => (
          <div key={id} className="scroll-mt-24" id={`${id}-report`} tabIndex={-1}>
            <h3>
              <button type="button" aria-expanded={open === id} aria-controls={`${id}-panel`}
                onClick={() => setOpen(open === id ? null : id)}
                className="flex w-full items-center gap-3 rounded-2xl p-4 text-left hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-brand-evergreen sm:px-6">
                <Icon aria-hidden className="shrink-0 text-brand-jadeText" size={21} />
                <span className="grow">
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-brand-textMuted">{hint}</span>
                </span>
                <ChevronDown aria-hidden className={`shrink-0 ${open === id ? "rotate-180" : ""}`} size={18} />
              </button>
            </h3>
            <div hidden={open !== id} id={`${id}-panel`}
              className="space-y-4 px-3 pb-4 sm:px-6 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:font-semibold [&_a]:text-brand-jadeText [&_a]:underline">
              {open === id && content}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
