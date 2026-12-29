"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Receipt } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { featureUsageKey } from "@/features/next-steps/use-feature-usage";

import { invoiceFee, invoiceJob, jobsKeys } from "./api";
import { LineEditor } from "./quote-form";
import { INVOICE_FIRST, blankLine, cleanLines, contactPayload, feeText, formatNaira, needsContact, quoteTotals } from "./logic";
import type { InvoiceFee, JobDetail, QuoteLine } from "./types";

const card = "rounded-2xl border border-brand-border bg-white p-4";
const primary = "min-h-12 w-full rounded-xl bg-brand-evergreen px-5 font-semibold text-white disabled:opacity-60";
const input = "mt-1 min-h-11 w-full rounded-xl border border-brand-border bg-white px-3";

/** Shown before the seller creates any job or quote invoice. */
export function FeeNotice({ amount, fee }: { amount?: number; fee?: InvoiceFee }) {
  const preview = useQuery({
    queryKey: jobsKeys.fee(amount ?? 0),
    queryFn: () => invoiceFee(amount ?? 0),
    enabled: !fee && amount !== undefined && amount >= 100,
    staleTime: 60_000,
  });
  const shown = fee ?? preview.data;
  if (!shown) return null;
  return <p className="rounded-xl bg-slate-50 p-3 text-xs text-brand-textMuted">{feeText(shown)}</p>;
}

/** Phone/email for the buyer when the job or quote has none. Every invoice is sent to them. */
export function ContactFields({ phone, email, onPhone, onEmail }: {
  phone: string; email: string; onPhone: (v: string) => void; onEmail: (v: string) => void;
}) {
  return (
    <fieldset className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm">
      <legend className="sr-only">Customer contact for the invoice</legend>
      <p className="text-amber-900">Every invoice is sent to the buyer so they can pay on it, even when they pay cash. Add their WhatsApp number or email.</p>
      <label className="block">
        <span className="font-semibold">WhatsApp number</span>
        <input type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => onPhone(e.target.value)} placeholder="0803 123 4567" className={input} />
      </label>
      <label className="block">
        <span className="font-semibold">Email</span>
        <input type="email" autoComplete="off" value={email} onChange={(e) => onEmail(e.target.value)} className={input} />
      </label>
    </fieldset>
  );
}

export function JobInvoiceCard({ job }: { job: JobDetail }) {
  const inv = job.invoice;
  if (!inv) return null;
  return (
    <section id="invoice" className={`${card} space-y-2`} aria-labelledby="job-invoice-heading">
      <div className="flex items-center justify-between gap-2">
        <h2 id="job-invoice-heading" className="font-semibold">Invoice {inv.invoice_id}</h2>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${inv.paid ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}>
          {inv.paid ? "Paid" : "Not paid yet"}
        </span>
      </div>
      <p className="text-sm">{formatNaira(inv.amount)} · sent to the customer to pay on it.</p>
      <FeeNotice fee={inv.fee} />
      <Link href={`/dashboard/invoices/${inv.invoice_id}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-jadeText">
        <Receipt aria-hidden className="h-4 w-4" /> Open invoice
      </Link>
    </section>
  );
}

/** "Create the invoice before handing over": from the approved quote, or from lines typed here. */
export function JobInvoicePanel({ job, onDone }: { job: JobDetail; onDone: (job: JobDetail) => void }) {
  const queryClient = useQueryClient();
  const fromQuote = job.approved_quote_id !== null;
  const [lines, setLines] = useState<QuoteLine[]>([blankLine("labour")]);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const askContact = needsContact(job);
  const total = quoteTotals(lines).total;
  const create = useMutation({
    mutationFn: () => invoiceJob(job.id, { ...(fromQuote ? {} : { lines: cleanLines(lines) }), ...contactPayload(phone, email) }),
    onSuccess: (updated) => {
      onDone(updated);
      void queryClient.invalidateQueries({ queryKey: featureUsageKey });
      void queryClient.invalidateQueries({ queryKey: ["quotes"] });
    },
  });
  const missingContact = askContact && !phone.trim() && !email.trim();
  const tooSmall = !fromQuote && total < 100;
  return (
    <section id="invoice" className="space-y-3 rounded-2xl border-2 border-amber-300 bg-amber-50/40 p-4" aria-labelledby="invoice-first-heading">
      <h2 id="invoice-first-heading" className="text-lg font-bold">{INVOICE_FIRST}</h2>
      <p className="text-sm">
        Every job is paid on a SuoOps invoice sent to the customer, even cash. Ready and Collected unlock once the job is invoiced.
      </p>
      {fromQuote ? (
        <p className="text-sm">The approved quote becomes the invoice, line by line.{" "}
          <Link className="font-semibold text-brand-jadeText underline" href={`/dashboard/quotes/${job.approved_quote_id}`}>See the quote</Link>
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-sm font-semibold">What are you charging for?</p>
          {lines.map((line, index) => (
            <LineEditor key={index} line={line} index={index}
              onChange={(patch) => setLines((all) => all.map((l, i) => (i === index ? { ...l, ...patch } : l)))}
              onRemove={lines.length > 1 ? () => setLines((all) => all.filter((_, i) => i !== index)) : undefined} />
          ))}
          <button type="button" onClick={() => setLines((all) => [...all, blankLine("parts")])}
            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-jadeText">
            <Plus aria-hidden className="h-4 w-4" /> Add a line
          </button>
          <p className="text-sm font-semibold">Total {formatNaira(total)}</p>
          {tooSmall && <p className="text-xs text-brand-textMuted">Free work stays on the invoice at ₦0, next to at least ₦100 of charges.</p>}
        </div>
      )}
      {askContact && <ContactFields phone={phone} email={email} onPhone={setPhone} onEmail={setEmail} />}
      <FeeNotice amount={fromQuote ? Number(job.quotes.find((q) => q.id === job.approved_quote_id)?.total ?? 0) : total} />
      <button type="button" className={primary} disabled={create.isPending || missingContact || tooSmall} onClick={() => create.mutate()}>
        {create.isPending ? "Creating invoice…" : fromQuote ? "Turn approved quote into invoice" : "Invoice this job"}
      </button>
      {create.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(create.error, "Could not create the invoice.")}</p>}
    </section>
  );
}
