"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, MessageCircle, Pencil, Printer } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { featureUsageKey } from "@/features/next-steps/use-feature-usage";

import { cancelQuote, convertQuote, getQuote, jobsKeys, recordDecision, sendQuote } from "./api";
import { ContactFields, FeeNotice } from "./invoice-panel";
import { QuoteForm } from "./quote-form";
import {
  KIND_LABELS,
  QUOTE_STATUS_LABELS,
  QUOTE_STATUS_STYLES,
  contactPayload,
  depositError,
  formatNaira,
  lagosDate,
  lagosDateTime,
  needsContact,
  whatsappShareUrl,
} from "./logic";
import type { LineKind, QuoteDetail as Quote } from "./types";

const card = "rounded-2xl border border-brand-border bg-white p-4";
const primary = "min-h-12 w-full rounded-xl bg-brand-evergreen px-5 font-semibold text-white disabled:opacity-60";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-brand-border bg-white px-4 text-sm font-semibold disabled:opacity-60";

function quoteShareText(q: Quote) {
  const first = q.customer_name.trim().split(/\s+/)[0];
  return `Hello${first ? ` ${first}` : ""}, here is your quote ${q.number} for ${formatNaira(q.total)}. You can approve or decline it here: ${q.public_url}`;
}

function ConvertPanel({ quote, onDone }: { quote: Quote; onDone: (q: Quote) => void }) {
  const { completed } = useNextStep();
  const queryClient = useQueryClient();
  const [withDeposit, setWithDeposit] = useState(false);
  const [deposit, setDeposit] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const total = Number(quote.total);
  const error = withDeposit ? depositError(deposit, total) : null;
  const askContact = needsContact(quote);
  const missingContact = askContact && !phone.trim() && !email.trim();
  const convert = useMutation({
    mutationFn: () => convertQuote(quote.id, {
      ...(withDeposit && deposit.trim() ? { deposit_amount: deposit.replace(/,/g, "") } : {}),
      ...contactPayload(phone, email),
    }),
    onSuccess: (updated) => {
      onDone(updated);
      void queryClient.invalidateQueries({ queryKey: featureUsageKey });
      completed("quote_invoiced", { quoteId: quote.id });
    },
  });
  return (
    <section className={`${card} space-y-3`} aria-labelledby="convert-heading">
      <h2 id="convert-heading" className="font-semibold">Turn into an invoice</h2>
      <p className="text-sm text-brand-textMuted">
        We copy every line (customer&apos;s own parts at ₦0) into a new invoice for {formatNaira(total)} and send it to the customer to pay on, even if they pay cash.
      </p>
      {askContact && <ContactFields phone={phone} email={email} onPhone={setPhone} onEmail={setEmail} />}
      {total >= 200 && <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={withDeposit} onChange={(e) => setWithDeposit(e.target.checked)} className="h-5 w-5" />
        Ask for a deposit first (the balance is a separate invoice, sent later)
      </label>}
      {withDeposit && (
        <label className="block text-sm">
          <span className="font-semibold">Deposit amount (₦)</span>
          <input inputMode="decimal" value={deposit} onChange={(e) => setDeposit(e.target.value.replace(/[^\d.,]/g, ""))}
            className="mt-1 min-h-11 w-full rounded-xl border border-brand-border px-3" aria-invalid={Boolean(error)} />
          {error && <span role="alert" className="mt-1 block text-red-700">{error}</span>}
        </label>
      )}
      <FeeNotice amount={withDeposit && deposit.trim() && !error ? Number(deposit.replace(/,/g, "")) : total} />
      <button type="button" className={primary} disabled={convert.isPending || missingContact || Boolean(error) || (withDeposit && !deposit.trim())} onClick={() => convert.mutate()}>
        {convert.isPending ? "Creating invoice…" : "Create invoice"}
      </button>
      {convert.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(convert.error, "Could not create the invoice.")}</p>}
    </section>
  );
}

export function QuoteDetail({ id }: { id: number }) {
  const queryClient = useQueryClient();
  const { completed } = useNextStep();
  const quote = useQuery({ queryKey: jobsKeys.quote(id), queryFn: () => getQuote(id), enabled: Number.isFinite(id) });
  const [editing, setEditing] = useState(false);
  const [notify, setNotify] = useState(true);
  const [copied, setCopied] = useState(false);

  const refresh = (q: Quote) => {
    queryClient.setQueryData(jobsKeys.quote(id), q);
    void queryClient.invalidateQueries({ queryKey: ["quotes", "list"] });
    void queryClient.invalidateQueries({ queryKey: ["jobs"] });
  };
  const send = useMutation({ mutationFn: () => sendQuote(id, notify), onSuccess: (q) => { refresh(q); completed("quote_sent", { quoteId: id, jobId: q.job_id ?? undefined }); } });
  const decide = useMutation({
    mutationFn: (decision: "approved" | "declined") => recordDecision(id, decision),
    onSuccess: (q, decision) => { refresh(q); if (decision === "approved") completed("quote_approved", { quoteId: id }); },
  });
  const cancel = useMutation({ mutationFn: () => cancelQuote(id), onSuccess: refresh });

  if (quote.isLoading) return <p className="py-10 text-center text-sm text-brand-textMuted">Loading quote…</p>;
  if (quote.isError || !quote.data) {
    return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{getApiErrorMessage(quote.error, "Could not load this quote.")}</p>;
  }
  const q = quote.data;
  if (editing) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => setEditing(false)} className="min-h-11 text-sm font-semibold text-brand-jadeText">Cancel editing</button>
        <QuoteForm existing={q} />
      </div>
    );
  }

  const canEdit = ["draft", "sent", "declined"].includes(q.status);
  const canSend = ["draft", "sent"].includes(q.status);
  const shared = q.status !== "draft" && q.status !== "cancelled";
  const actionError = send.error ?? decide.error ?? cancel.error;
  const hasContact = Boolean(q.customer_phone || q.customer_email);

  return (
    <div className="space-y-4">
      <article className={`${card} space-y-3 print:border-0`}>
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-brand-textMuted">Quote {q.number}</p>
            <h1 className="break-words text-2xl font-bold">{q.title || q.customer_name}</h1>
            <p className="text-sm">For {q.customer_name}{q.job ? <> · job <Link className="underline print:no-underline" href={`/dashboard/jobs/${q.job.id}`}>{q.job.tag}</Link></> : null}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${QUOTE_STATUS_STYLES[q.status]}`}>{QUOTE_STATUS_LABELS[q.status]}</span>
        </header>
        <table className="w-full text-sm">
          <thead className="sr-only"><tr><th>Item</th><th>Amount</th></tr></thead>
          <tbody className="divide-y">
            {q.lines.map((line, index) => (
              <tr key={index}>
                <td className="py-2 pr-2">
                  <span className="block">{line.description}</span>
                  <span className="text-xs text-brand-textMuted">
                    {KIND_LABELS[line.kind]} · {line.quantity} × {line.customer_supplied ? "customer's own" : formatNaira(line.unit_price)}
                  </span>
                </td>
                <td className="py-2 text-right align-top">{line.customer_supplied ? "—" : formatNaira(Number(line.unit_price) * line.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="space-y-1 border-t border-brand-border pt-2 text-sm">
          {(Object.keys(q.totals) as LineKind[]).filter((k) => Number(q.totals[k]) > 0).map((k) => (
            <div key={k} className="flex justify-between"><dt>{KIND_LABELS[k]}</dt><dd>{formatNaira(q.totals[k])}</dd></div>
          ))}
          <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{formatNaira(q.total)}</dd></div>
        </dl>
        {q.notes && <p className="whitespace-pre-line text-sm">{q.notes}</p>}
        <p className="text-xs text-brand-textMuted">
          {q.valid_until && <>Valid until {lagosDate(q.valid_until)}. </>}
          {q.decided_at && <>{q.status === "declined" ? "Declined" : "Approved"} {q.decided_by === "customer" ? "by the customer" : "by you"} on {lagosDateTime(q.decided_at)}.</>}
        </p>
        {q.decision_note && <p className="text-sm"><span className="font-semibold">Customer note:</span> {q.decision_note}</p>}
      </article>

      <div className="space-y-4 print:hidden">
        {canSend && (
          <section className={`${card} space-y-3`} aria-labelledby="send-heading">
            <h2 id="send-heading" className="font-semibold">{q.status === "draft" ? "Send to the customer" : "Waiting for the customer"}</h2>
            <p className="text-sm text-brand-textMuted">They open the link, see the price and tap Approve or Decline. You get a message when they answer.</p>
            {q.status === "draft" ? (
              <>
                {hasContact && (
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-5 w-5" />
                    Also send it to them by WhatsApp or email
                  </label>
                )}
                <button type="button" className={primary} disabled={send.isPending} onClick={() => send.mutate()}>
                  {send.isPending ? "Sending…" : "Send quote"}
                </button>
              </>
            ) : null}
          </section>
        )}

        {shared && (
          <div className="flex flex-wrap gap-2">
            <a href={whatsappShareUrl(quoteShareText(q), q.customer_phone)} target="_blank" rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-semibold text-white">
              <MessageCircle aria-hidden className="h-4 w-4" /> Share on WhatsApp
            </a>
            <button type="button" className={secondary} onClick={async () => { await navigator.clipboard.writeText(q.public_url); setCopied(true); }}>
              <Copy aria-hidden className="h-4 w-4" /> {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        )}

        {q.status === "approved" && (
          <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
            Approved — create the invoice now so the customer can pay.
          </p>
        )}
        {q.status === "approved" && <ConvertPanel quote={q} onDone={refresh} />}

        {q.status === "invoiced" && q.invoice_id && (
          <Link href={`/dashboard/invoices/${q.invoice_id}`} className={`${primary} inline-flex items-center justify-center`}>View invoice</Link>
        )}

        {canSend && (
          <section className={`${card} space-y-2`} aria-labelledby="decision-heading">
            <h2 id="decision-heading" className="text-sm font-semibold">Customer answered by phone or in person?</h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondary} disabled={decide.isPending} onClick={() => decide.mutate("approved")}>Mark approved</button>
              <button type="button" className={secondary} disabled={decide.isPending} onClick={() => decide.mutate("declined")}>Mark declined</button>
            </div>
          </section>
        )}

        <div className="flex flex-wrap gap-2">
          {canEdit && <button type="button" className={secondary} onClick={() => setEditing(true)}><Pencil aria-hidden className="h-4 w-4" /> Edit</button>}
          <button type="button" className={secondary} onClick={() => window.print()}><Printer aria-hidden className="h-4 w-4" /> Print</button>
          {!["invoiced", "cancelled"].includes(q.status) && (
            <button type="button" className={`${secondary} text-red-700`} disabled={cancel.isPending}
              onClick={() => { if (window.confirm("Cancel this quote? The customer's link will stop working.")) cancel.mutate(); }}>Cancel quote</button>
          )}
        </div>
        {actionError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(actionError, "Something went wrong. Please try again.")}</p>}
      </div>
    </div>
  );
}
