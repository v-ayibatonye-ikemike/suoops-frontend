"use client";

import Link from "next/link";
import { Plus } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { formatUsdt } from "@/lib/invoice-usdt";
import { useNewInvoiceDrawer } from "@/features/dashboard/new-invoice-provider";
import type { Invoice } from "@/features/invoices/use-invoices";

import { RECENT_INVOICES, useRecentInvoices } from "./use-home-data";

const PILL: Record<string, { label: string; cls: string }> = {
  pending: { label: "Unpaid", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  awaiting_confirmation: { label: "To confirm", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  cancelled: { label: "Cancelled", cls: "bg-slate-50 text-slate-600 border-slate-200" },
};

function amount(invoice: Invoice) {
  const value = Number(invoice.amount) || 0;
  if (invoice.currency === "USDT") return formatUsdt(value);
  if (invoice.currency === "USD") return `$${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  return `₦${value.toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;
}

export function RecentInvoices() {
  const newInvoice = useNewInvoiceDrawer();
  const { data, isLoading, error, refetch } = useRecentInvoices();
  const items = data?.items ?? [];

  return (
    <section aria-labelledby="recent-invoices-title" className="rounded-2xl border border-brand-border bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="recent-invoices-title" className="text-base font-bold text-brand-text">Recent invoices</h2>
        {items.length > 0 && (
          <Link href="/dashboard/invoices" className="inline-flex min-h-11 items-center whitespace-nowrap text-sm font-semibold text-brand-jadeText underline">
            See all invoices
          </Link>
        )}
      </div>
      {isLoading ? (
        <ul aria-busy="true" className="mt-2 space-y-2">
          {Array.from({ length: 3 }, (_, i) => <li key={i} className="h-12 animate-pulse rounded-lg bg-brand-background" />)}
        </ul>
      ) : error ? (
        <p role="alert" className="mt-2 text-sm text-amber-900">
          {getApiErrorMessage(error, "Could not load invoices.")}
          <button type="button" onClick={() => void refetch()} className="min-h-11 px-2 font-semibold underline">Retry invoices</button>
        </p>
      ) : items.length === 0 ? (
        <div className="mt-2 text-sm text-brand-textMuted">
          <p>No invoices yet. Your first one takes a minute.</p>
          <button type="button" onClick={() => newInvoice.open()}
            className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand-jadeText underline">
            <Plus aria-hidden className="h-4 w-4" /> Create invoice
          </button>
        </div>
      ) : (
        <ul className="mt-1 divide-y divide-brand-border">
          {items.slice(0, RECENT_INVOICES).map((invoice) => {
            const pill = PILL[invoice.status] ?? { label: invoice.status, cls: "bg-slate-50 text-slate-600 border-slate-200" };
            return (
              <li key={invoice.invoice_id}>
                <Link href={`/dashboard/invoices/${encodeURIComponent(invoice.invoice_id)}`}
                  className="flex min-h-14 items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-brand-text">
                      {invoice.customer_name || invoice.display_number || invoice.invoice_id}
                    </span>
                    <span className="block truncate text-xs text-brand-textMuted">{invoice.display_number ?? invoice.invoice_id}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-sm font-bold tabular-nums text-brand-text">{amount(invoice)}</span>
                    <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${pill.cls}`}>{pill.label}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
