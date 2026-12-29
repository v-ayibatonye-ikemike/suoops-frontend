"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { featureUsageKey } from "@/features/next-steps/use-feature-usage";

import { createQuote, getJob, jobsKeys, updateQuote } from "./api";
import { KIND_LABELS, blankLine, cleanLines, formatNaira, lagosIsoDate, quoteTotals } from "./logic";
import type { LineKind, QuoteDetail, QuoteLine } from "./types";

const input = "min-h-11 w-full rounded-xl border border-brand-border bg-white px-3";
const label = "block text-sm font-semibold";
const KINDS: LineKind[] = ["parts", "labour", "other"];

export function LineEditor({ line, index, onChange, onRemove }: {
  line: QuoteLine; index: number; onChange: (patch: Partial<QuoteLine>) => void; onRemove?: () => void;
}) {
  return (
    <div className="space-y-2 rounded-2xl border border-brand-border bg-white p-3">
      <div className="flex gap-2">
        <label className="sr-only" htmlFor={`line-desc-${index}`}>Line {index + 1} description</label>
        <input id={`line-desc-${index}`} value={line.description} maxLength={200} onChange={(e) => onChange({ description: e.target.value })}
          placeholder={line.kind === "labour" ? "e.g. Fit brake pads" : line.kind === "parts" ? "e.g. Brake pads (front)" : "e.g. Transport"}
          className={`${input} flex-1`} />
        {onRemove && (
          <button type="button" aria-label={`Remove line ${index + 1}`} onClick={onRemove}
            className="grid min-h-11 min-w-11 place-items-center rounded-xl border border-brand-border">
            <X aria-hidden className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label={`Line ${index + 1} type`}>
        {KINDS.map((kind) => (
          <button key={kind} type="button" aria-pressed={line.kind === kind}
            onClick={() => onChange({ kind, customer_supplied: kind === "parts" ? line.customer_supplied : false })}
            className={`min-h-9 rounded-full border px-3 text-xs font-semibold ${line.kind === kind ? "border-brand-evergreen bg-brand-evergreen text-white" : "border-brand-border"}`}>
            {KIND_LABELS[kind]}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <label className="w-20 text-xs">
          <span className="block text-brand-textMuted">Qty</span>
          <input type="number" inputMode="numeric" min={1} max={999} step={1} value={line.quantity}
            onChange={(e) => onChange({ quantity: Number(e.target.value) })} className={input} />
        </label>
        <label className="flex-1 text-xs">
          <span className="block text-brand-textMuted">Price each (₦)</span>
          <input type="text" inputMode="decimal" value={line.customer_supplied ? "0" : line.unit_price} disabled={line.customer_supplied}
            onChange={(e) => onChange({ unit_price: e.target.value.replace(/[^\d.,]/g, "") })} placeholder="0" className={`${input} disabled:bg-slate-50`} />
        </label>
      </div>
      {line.kind === "parts" && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={line.customer_supplied} onChange={(e) => onChange({ customer_supplied: e.target.checked })} className="h-5 w-5" />
          Customer brought this part (no charge)
        </label>
      )}
    </div>
  );
}

export function QuoteForm({ jobId, existing }: { jobId?: number; existing?: QuoteDetail }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const linkedJobId = existing?.job_id ?? jobId;
  const job = useQuery({ queryKey: jobsKeys.detail(linkedJobId ?? 0), queryFn: () => getJob(linkedJobId!), enabled: Boolean(linkedJobId) && !existing });

  const [name, setName] = useState(existing?.customer_name ?? "");
  const [phone, setPhone] = useState(existing?.customer_phone ?? "");
  const [email, setEmail] = useState(existing?.customer_email ?? "");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [lines, setLines] = useState<QuoteLine[]>(existing?.lines.map((l) => ({ ...l, unit_price: String(Number(l.unit_price)) })) ?? [blankLine("parts"), blankLine("labour")]);
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [validUntil, setValidUntil] = useState(existing?.valid_until ?? lagosIsoDate(7));
  const totals = quoteTotals(lines);
  const cleaned = cleanLines(lines);
  const needsCustomer = !linkedJobId;

  const save = useMutation({
    mutationFn: () => {
      const body = {
        title: title.trim() || null,
        lines: cleaned,
        notes: notes.trim() || null,
        valid_until: validUntil || null,
        ...(needsCustomer ? { customer_name: name.trim(), customer_phone: phone.trim() || null, customer_email: email.trim() || null } : {}),
      };
      return existing ? updateQuote(existing.id, body) : createQuote({ ...body, job_id: linkedJobId ?? null });
    },
    onSuccess: (quote) => {
      queryClient.setQueryData(jobsKeys.quote(quote.id), quote);
      void queryClient.invalidateQueries({ queryKey: ["quotes", "list"] });
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: featureUsageKey });
      router.push(`/dashboard/quotes/${quote.id}`);
    },
  });

  const setLine = (index: number, patch: Partial<QuoteLine>) => setLines(lines.map((l, i) => (i === index ? { ...l, ...patch } : l)));
  const canSave = cleaned.length > 0 && totals.total > 0 && (!needsCustomer || name.trim().length > 0);

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (canSave) save.mutate(); }}>
      {linkedJobId ? (
        <p className="rounded-xl bg-brand-evergreen/5 p-3 text-sm">
          For job {job.data ? <strong>{job.data.tag} · {job.data.item_description} ({job.data.customer_name})</strong> : existing?.customer_name ?? "…"}
        </p>
      ) : (
        <fieldset className="space-y-3">
          <legend className="text-lg font-semibold">Customer</legend>
          <div>
            <label className={label} htmlFor="q-name">Name</label>
            <input id="q-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={input} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="q-phone">Phone (WhatsApp)</label>
              <input id="q-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} />
            </div>
            <div>
              <label className={label} htmlFor="q-email">Email <span className="font-normal text-brand-textMuted">(optional)</span></label>
              <input id="q-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
            </div>
          </div>
        </fieldset>
      )}

      <div>
        <label className={label} htmlFor="q-title">What is this quote for? <span className="font-normal text-brand-textMuted">(optional)</span></label>
        <input id="q-title" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Brake service, Wedding catering for 150 guests" className={input} />
      </div>

      <fieldset className="space-y-3">
        <legend className="text-lg font-semibold">Items</legend>
        {lines.map((line, index) => (
          <LineEditor key={index} line={line} index={index} onChange={(patch) => setLine(index, patch)}
            onRemove={lines.length > 1 ? () => setLines(lines.filter((_, i) => i !== index)) : undefined} />
        ))}
        {lines.length < 50 && (
          <div className="flex flex-wrap gap-2">
            {KINDS.map((kind) => (
              <button key={kind} type="button" onClick={() => setLines([...lines, blankLine(kind)])}
                className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-brand-border bg-white px-3 text-sm font-semibold">
                <Plus aria-hidden className="h-4 w-4" /> {KIND_LABELS[kind]}
              </button>
            ))}
          </div>
        )}
      </fieldset>

      <dl className="space-y-1 rounded-2xl border border-brand-border bg-white p-4 text-sm">
        {KINDS.map((kind) => totals[kind] > 0 && (
          <div key={kind} className="flex justify-between"><dt>{KIND_LABELS[kind]}</dt><dd>{formatNaira(totals[kind])}</dd></div>
        ))}
        <div className="flex justify-between border-t border-brand-border pt-2 text-base font-bold"><dt>Total</dt><dd>{formatNaira(totals.total)}</dd></div>
      </dl>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="q-valid">Valid until</label>
          <input id="q-valid" type="date" min={lagosIsoDate()} value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={input} />
        </div>
      </div>
      <div>
        <label className={label} htmlFor="q-notes">Notes for the customer <span className="font-normal text-brand-textMuted">(optional)</span></label>
        <textarea id="q-notes" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Price includes 3 months warranty on parts." className={`${input} py-2`} />
      </div>

      {save.isError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(save.error, "Could not save the quote.")}</p>}
      <button type="submit" disabled={!canSave || save.isPending}
        className="min-h-12 w-full rounded-xl bg-brand-evergreen px-5 font-semibold text-white disabled:opacity-60">
        {save.isPending ? "Saving…" : existing ? "Save changes" : "Save quote"}
      </button>
      {!canSave && <p className="text-center text-xs text-brand-textMuted">Add at least one item with a price.</p>}
    </form>
  );
}
