"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { getCustomerInsights, type CustomerInsight } from "@/api/analytics";
import { getApiErrorMessage } from "@/api/errors";
import { useNewInvoiceDrawer } from "./new-invoice-provider";

export function CustomerActivity() {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const drawer = useNewInvoiceDrawer();
  const query = useQuery({
    queryKey: ["customer-insights", 20, search.trim(), offset],
    queryFn: () => getCustomerInsights(20, { search: search.trim(), offset }),
    enabled: expanded,
    staleTime: 60_000,
    retry: false,
    gcTime: 0,
  });
  function invoiceAgain(customer: CustomerInsight) {
    const accepted = drawer.openDraft({
      customer_name: customer.name,
      customer_phone: customer.phone,
      customer_email: customer.email,
      currency: "NGN",
      lines: [],
    });
    if (!accepted) {
      toast.error("Finish or close your current invoice or sale before starting another.");
    }
  }

  return (
    <details className="rounded-xl border border-brand-border bg-white p-4 sm:p-5"
      onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-semibold text-brand-text">
        Customers &amp; repeat sales
      </summary>
      {expanded && <div className="mt-4">
        <p className="text-sm text-brand-textMuted">
          Search all customers with invoice history by name, phone or email.
          Start another invoice with saved contact details; review it before creating or sending.
        </p>
        <label className="mt-4 block text-sm font-semibold text-brand-text">
          Search all customers
          <input type="search" value={search} onChange={(event) => {
            setSearch(event.target.value); setOffset(0);
          }} className="mt-2 block min-h-11 w-full rounded-lg border border-brand-border px-3 font-normal"
            placeholder="Name, phone number or email" />
        </label>
        {query.isLoading ? <p role="status" className="mt-3 text-sm">Loading customer activity...</p>
          : query.error || !query.data ? (
            <div role="alert" className="mt-3 text-sm text-amber-900">
              {getApiErrorMessage(query.error, "Could not load customer activity. Your customer history has not been changed.")}
              <button type="button" onClick={() => void query.refetch()} className="ml-2 font-semibold underline">
                Retry customers
              </button>
            </div>
          ) : query.data.customers.length === 0 ? (
            <p className="mt-3 text-sm text-brand-textMuted">
              {search.trim() ? "No matching customers. Try another name, phone or email." : "No customer invoice history yet. Named customers will appear here after you create their invoices."}
            </p>
          ) : (
            <>
                <ul className="mt-3 divide-y divide-brand-border">
                  {query.data.customers.map((customer) => (
                    <li key={customer.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-brand-text">{customer.name}</p>
                        {customer.phone && <p className="break-all text-sm text-brand-textMuted">{customer.phone}</p>}
                        {customer.email && <p className="break-all text-sm text-brand-textMuted">{customer.email}</p>}
                        <p className="mt-1 text-xs capitalize text-brand-textMuted">{customer.status.replace("_", " ")}</p>
                        <p className="mt-1 text-xs text-brand-textMuted">
                          {customer.invoice_count} invoices · {customer.paid_count} paid · Last invoice {customer.last_purchase_days_ago === 0 ? "today" : `${customer.last_purchase_days_ago} days ago`}
                        </p>
                      </div>
                      <button type="button" onClick={() => invoiceAgain(customer)}
                        aria-label={`Create another invoice for ${customer.name}`}
                        className="min-h-11 shrink-0 self-start rounded-lg border border-brand-border px-3 text-sm font-semibold text-brand-jadeText">
                        Invoice again
                      </button>
                    </li>
                  ))}
                </ul>
                <nav aria-label="Customer pages" className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  <button type="button" disabled={offset === 0 || query.isFetching}
                    onClick={() => setOffset((value) => Math.max(0, value - 20))} className="min-h-11 underline disabled:opacity-40">Previous customers</button>
                  <span>{offset + 1}–{offset + query.data.customers.length}{query.data.total_customers != null ? ` of ${query.data.total_customers}` : ""}</span>
                  <button type="button" disabled={!query.data.has_more || query.isFetching}
                    onClick={() => setOffset((value) => value + 20)} className="min-h-11 underline disabled:opacity-40">Next customers</button>
                </nav>
            </>
          )}
      </div>}
    </details>
  );
}
