"use client";

import { formatUsdt, usdtDecimal } from "@/lib/invoice-usdt";

import Link from "next/link";
import { useMemo, useState } from "react";

import { getInvoiceStatusMeta } from "./status-map";
import { type Invoice, useInvoices } from "./use-invoices";

/** Format an amount using the invoice's own currency (no conversion). */
function formatInvoiceAmount(amount: number, currency: string): string {
  if (currency === "USDT") return formatUsdt(amount);
  const sym = currency === "USD" ? "$" : "₦";
  return `${sym}${amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: currency === "USD" ? 2 : 0,
  })}`;
}

export function InvoiceList() {
  const { data, isLoading, error } = useInvoices();
  const [statusFilter, setStatusFilter] = useState<string>("awaiting_confirmation");
  const [searchQuery, setSearchQuery] = useState("");

  const invoices = useMemo(() => Array.isArray(data?.items) ? data.items : [], [data]);

  // Filter invoices by status and search query
  const filteredInvoices = useMemo(() => {
    let filtered = invoices;

    // Apply status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((inv) => inv.status === statusFilter);
    }

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (inv) =>
          inv.invoice_id.toLowerCase().includes(query) ||
          inv.display_number?.toLowerCase().includes(query) ||
          (inv.currency === "USDT" ? usdtDecimal(Number(inv.amount)) : inv.amount.toString()).includes(query)
      );
    }

    return filtered;
  }, [invoices, statusFilter, searchQuery]);

  const hasInvoices = invoices.length > 0;
  const hasFilteredInvoices = filteredInvoices.length > 0;

  // Status counts for filter badges
  const statusCounts = useMemo(() => {
    return {
      all: invoices.length,
      pending: invoices.filter((inv) => inv.status === "pending").length,
      awaiting_confirmation: invoices.filter(
        (inv) => inv.status === "awaiting_confirmation"
      ).length,
      paid: invoices.filter((inv) => inv.status === "paid").length,
    };
  }, [invoices]);

  if (isLoading) {
    return (
      <div className="rounded-lg border border-brand-border bg-white p-6 shadow-card">
        <p className="text-sm text-brand-textMuted">Loading invoices...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-6 shadow-card">
        <p className="text-sm text-rose-800">
          Failed to load invoices. Please refresh.
        </p>
      </div>
    );
  }

  const badgeToneClass = (tone: string | undefined) => {
    switch (tone) {
      case "success":
        return "bg-brand-statusPaidBg text-brand-statusPaidText border border-green-200";
      case "warning":
        return "bg-brand-statusPendingBg text-brand-statusPendingText border border-amber-200";
      case "danger":
        return "bg-red-50 text-red-700 border border-red-200";
      default:
        return "bg-brand-background text-brand-textMuted border border-brand-border";
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-brand-border bg-white p-5 shadow-card">
        <h2 className="mb-4 text-lg font-bold text-brand-text">
          Recent Invoices
        </h2>

        {/* Search */}
        <input aria-label="Search invoices by ID or amount"
          type="text"
          placeholder="Search by ID or amount..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="mb-4 w-full rounded-lg border border-brand-border bg-white px-4 py-2.5 text-sm text-brand-text outline-none transition focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/20"
        />

        {/* Filter Buttons */}
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              { key: "awaiting_confirmation", label: "Awaiting" },
              { key: "pending", label: "Pending" },
              { key: "paid", label: "Paid" },
              { key: "all", label: "All" },
            ] as const
          ).map((filter) => (
            <button
              key={filter.key}
              onClick={() => setStatusFilter(filter.key)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
                statusFilter === filter.key
                  ? "border-brand-jade bg-brand-jade text-white shadow-sm"
                  : "border-brand-jade/50 bg-brand-jade/10 text-brand-evergreen hover:border-brand-jade/70"
              }`}
            >
              {filter.label} ({statusCounts[filter.key] as number})
            </button>
          ))}
        </div>

        {/* Invoice List */}
        <div className="max-h-[600px] space-y-3 overflow-y-auto">
          {hasFilteredInvoices ? (
            filteredInvoices.map((invoice: Invoice) => {
              const status = getInvoiceStatusMeta(invoice);

              return (
                <div
                  key={invoice.invoice_id}
                  className="rounded-lg border border-brand-border bg-brand-background p-4 transition hover:border-brand-jade/40 hover:shadow-card-hover"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <strong className="text-sm font-bold text-brand-text">
                          {invoice.display_number ?? invoice.invoice_id}
                        </strong>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${badgeToneClass(
                            status.tone
                          )}`}
                        >
                          {status.label}
                        </span>
                      </div>
                      <p className="mt-1 text-lg font-bold text-brand-primary">
                        {formatInvoiceAmount(Number(invoice.amount) || 0, invoice.currency ?? "NGN")}
                      </p>
                    </div>
                  </div>
                  {invoice.pdf_url && (
                    <div className="mt-3">
                      <Link
                        href={invoice.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-full bg-brand-jade px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-jadeHover"
                      >
                        📄 View PDF
                      </Link>
                    </div>
                  )}
                </div>
              );
            })
          ) : hasInvoices ? (
            <div className="rounded-lg border border-dashed border-brand-border bg-brand-background p-6 text-center">
              <p className="text-sm text-brand-textMuted">
                No invoices match your filters.
              </p>
              <button
                onClick={() => {
                  setStatusFilter("all");
                  setSearchQuery("");
                }}
                className="mt-4 inline-flex rounded-lg border border-brand-jade bg-brand-jade px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-brand-jadeHover"
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-brand-border bg-brand-background p-6 text-center text-sm text-brand-textMuted">
              No invoices yet. Create one to see it here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
