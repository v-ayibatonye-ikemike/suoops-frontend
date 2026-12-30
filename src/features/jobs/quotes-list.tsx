"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";

import { jobsKeys, listQuotes } from "./api";
import { QUOTE_STATUS_LABELS, QUOTE_STATUS_STYLES, formatNaira, lagosDate } from "./logic";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "sent", label: "Waiting" },
  { key: "approved", label: "Approved" },
  { key: "invoiced", label: "Invoiced" },
  { key: "declined", label: "Declined" },
  { key: "expired", label: "Expired" },
];

export function QuotesList() {
  const params = useSearchParams();
  const initial = params?.get("status") ?? "all";
  const [status, setStatus] = useState(FILTERS.some((f) => f.key === initial) ? initial : "all");
  const quotes = useQuery({ queryKey: jobsKeys.quotes(status), queryFn: () => listQuotes(status) });
  const approvedWaiting = Boolean(useFeatureUsage().data?.has_approved_quote);

  return (
    <div className="space-y-4">
      <Link href="/dashboard/quotes/new"
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-5 font-semibold text-white sm:w-auto">
        <Plus aria-hidden className="h-4 w-4" /> New quote
      </Link>
      {approvedWaiting && status !== "approved" && (
        <button type="button" onClick={() => setStatus("approved")}
          className="block w-full rounded-xl bg-emerald-50 p-3 text-left text-sm font-semibold text-emerald-900">
          A customer approved a quote. Create the invoice now so they can pay →
        </button>
      )}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Filter quotes">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={status === f.key} onClick={() => setStatus(f.key)}
            className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${status === f.key ? "border-brand-evergreen bg-brand-evergreen text-white" : "border-brand-border bg-white"}`}>
            {f.label}
          </button>
        ))}
      </div>
      {quotes.isLoading && <p className="py-8 text-center text-sm text-brand-textMuted">Loading quotes…</p>}
      {quotes.isError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(quotes.error, "Could not load quotes.")}</p>}
      {quotes.data && quotes.data.items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-brand-border bg-white p-6 text-center text-sm">
          <p className="font-semibold">No quotes here yet</p>
          <p className="mt-1 text-brand-textMuted">Send a price before you start work. The customer approves with one tap, then you turn it into an invoice.</p>
        </div>
      )}
      <ul className="space-y-2">
        {quotes.data?.items.map((q) => (
          <li key={q.id}>
            <Link href={`/dashboard/quotes/${q.id}`} className="block rounded-2xl border border-brand-border bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-brand-textMuted">{q.number}</p>
                  <p className="truncate font-semibold">{q.customer_name}</p>
                  {q.title && <p className="truncate text-sm text-brand-textMuted">{q.title}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-bold">{formatNaira(q.total)}</p>
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${QUOTE_STATUS_STYLES[q.status]}`}>{QUOTE_STATUS_LABELS[q.status]}</span>
                </div>
              </div>
              {q.valid_until && q.status === "sent" && <p className="mt-2 text-xs text-brand-textMuted">Valid until {lagosDate(q.valid_until)}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
