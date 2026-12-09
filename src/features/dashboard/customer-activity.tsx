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
  const drawer = useNewInvoiceDrawer();
  const query = useQuery({
    queryKey: ["customer-insights", 100],
    queryFn: () => getCustomerInsights(100),
    enabled: expanded,
    staleTime: 60_000,
    retry: false,
    gcTime: 0,
  });
  const term = search.trim().toLowerCase();
  const customers = query.data?.customers.filter((customer) =>
    customer.name.toLowerCase().includes(term) || customer.phone?.includes(term),
  );

  function invoiceAgain(customer: CustomerInsight) {
    const accepted = drawer.openDraft({
      customer_name: customer.name,
      customer_phone: customer.phone,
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
          Showing up to 100 customers with invoice history. Search covers this list.
          Start another invoice with saved contact details; review it before creating or sending.
        </p>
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
              No customer invoice history yet. Named customers will appear here after you create their invoices.
            </p>
          ) : (
            <>
              <label className="mt-4 block text-sm font-semibold text-brand-text">
                Search these customers
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                  className="mt-2 block min-h-11 w-full rounded-lg border border-brand-border px-3 font-normal"
                  placeholder="Name or phone number" />
              </label>
              {customers?.length === 0 ? <p className="mt-3 text-sm">No matching customers in this list.</p> : (
                <ul className="mt-3 divide-y divide-brand-border">
                  {customers?.map((customer) => (
                    <li key={customer.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-brand-text">{customer.name}</p>
                        {customer.phone && <p className="break-all text-sm text-brand-textMuted">{customer.phone}</p>}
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
              )}
            </>
          )}
      </div>}
    </details>
  );
}
