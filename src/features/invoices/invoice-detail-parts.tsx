"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { formatUsdt } from "@/lib/invoice-usdt";
import type { InvoicePaymentMode } from "./status-map";
import type { InvoiceDetail } from "./use-invoice-detail";

export const SUPPORT_URL = "https://support.suoops.com";

/** Format an amount using the invoice's own currency (no conversion). */
export function formatInvoiceAmount(amount: number, currency: string): string {
  if (currency === "USDT") return formatUsdt(amount);
  if (currency === "USD") {
    return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `₦${amount.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

/** wa.me link with a prefilled message, addressed to the customer's Nigerian number when known. */
export function whatsappLink(text: string, phone?: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  const to = digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

/** "17 Oct 2025"; `null` when missing so callers can hide the row entirely. */
export function formatShortDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

function statusToneClass(tone: string | undefined) {
  switch (tone) {
    case "success":
      return "border border-brand-statusPaidText/20 bg-brand-statusPaidBg text-brand-statusPaidText";
    case "warning":
      return "border border-brand-statusPendingText/20 bg-brand-statusPendingBg text-brand-statusPendingText";
    case "danger":
      return "border border-rose-200 bg-rose-50 text-rose-700";
    default:
      return "border border-brand-border bg-brand-background text-brand-textMuted";
  }
}

export function StatusPill({ label, tone }: { label: string; tone?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusToneClass(tone)}`}
      aria-live="polite"
      aria-label={`Invoice status: ${label}`}
    >
      {label}
    </span>
  );
}

const MODE_LABEL: Record<InvoicePaymentMode, string> = {
  manual: "Bank transfer",
  online: "Online checkout",
  usdt: "USDT",
};

export function PaymentModeChip({ mode }: { mode: InvoicePaymentMode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
        mode === "manual" ? "bg-slate-100 text-slate-700" : "bg-brand-jade/15 text-brand-jadeText"
      }`}
    >
      {MODE_LABEL[mode]}
    </span>
  );
}

/** Collapsed-by-default section. Native <details> keeps it keyboard and screen-reader accessible. */
export function Disclosure({
  title,
  hint,
  defaultOpen = false,
  children,
}: {
  title: string;
  hint?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group border-t border-brand-border" open={defaultOpen}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm font-semibold text-brand-text [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span className="flex min-w-0 items-center gap-2 text-xs font-medium text-brand-textMuted">
          {hint && <span className="truncate">{hint}</span>}
          <ChevronDown aria-hidden className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

export function LineItems({ invoice }: { invoice: InvoiceDetail }) {
  const currency = invoice.currency ?? "NGN";
  return (
    <ul className="divide-y divide-brand-border text-sm" aria-label="Line items">
      {(invoice.lines ?? []).map((line) => (
        <li key={line.id} className="flex items-start justify-between gap-3 py-2">
          <span className="min-w-0 break-words text-brand-text">
            {line.description}
            <span className="block text-xs text-brand-textMuted">
              {line.quantity} × {formatInvoiceAmount(Number(line.unit_price) || 0, currency)}
            </span>
          </span>
          <span className="shrink-0 font-semibold text-brand-text">
            {formatInvoiceAmount((Number(line.unit_price) || 0) * line.quantity, currency)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ExpenseDetails({ invoice }: { invoice: InvoiceDetail }) {
  return (
    <section className="space-y-3">
      {(invoice.vendor_name || invoice.category) && (
        <dl className="grid grid-cols-2 gap-3 text-sm">
          {invoice.vendor_name && (
            <div>
              <dt className="text-xs text-brand-textMuted">Vendor</dt>
              <dd className="font-semibold text-brand-text break-words">{invoice.vendor_name}</dd>
            </div>
          )}
          {invoice.category && (
            <div>
              <dt className="text-xs text-brand-textMuted">Category</dt>
              <dd className="font-semibold text-brand-text break-words">{invoice.category}</dd>
            </div>
          )}
        </dl>
      )}
      <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900">
        This expense was automatically marked as paid when recorded for tax tracking.
      </p>
      {invoice.receipt_url && (
        <a
          href={invoice.receipt_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-lg border border-brand-jade px-4 text-sm font-semibold text-brand-jadeText hover:bg-brand-jade/10"
        >
          View receipt / proof of purchase
        </a>
      )}
    </section>
  );
}
