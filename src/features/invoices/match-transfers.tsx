"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { apiClient } from "@/api/client";

type Candidate = {
  invoice_id: string; display_number: string | null; payment_reference: string; customer_name: string | null;
  amount: string; balance_due: string; created_at: string | null;
};
type Credit = {
  index: number; amount: string; text: string; match: Candidate | null; candidates: Candidate[];
  confidence: "reference" | "amount_name" | "amount" | "part_payment" | null;
  status: "matched" | "choose" | "unmatched" | "recorded";
};
type MatchResult = { credits: Credit[]; unpaid: { count: number; total: string } };

const naira = (value: number) => `₦${value.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const label = (invoice: Candidate) => `${invoice.display_number ?? invoice.invoice_id} · ${invoice.customer_name ?? "Customer"}`;
const why = { reference: "Reference found", amount_name: "Amount and name match", amount: "Only invoice with this amount" };

function errorDetail(error: unknown) {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === "string" ? detail : "Couldn't save the payment. Try again.";
}

function CreditRow({ credit, done, onRecord }: {
  credit: Credit; done?: string; onRecord: (credit: Credit, invoice: Candidate) => Promise<void>;
}) {
  const [picked, setPicked] = useState<string>("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const target = credit.match ?? credit.candidates.find(c => c.invoice_id === picked);
  const amount = Number(credit.amount);
  const record = async () => {
    if (!target) return;
    setSaving(true); setError("");
    try { await onRecord(credit, target); } catch (err) { setError(errorDetail(err)); } finally { setSaving(false); }
  };
  const extra = target ? amount - Number(target.balance_due) : 0;
  return <li className="space-y-2 rounded-lg border border-brand-border p-3 text-sm">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <strong>{naira(amount)}</strong>
      <span className="break-all text-xs text-brand-textMuted">{credit.text}</span>
    </div>
    {done ? <p className="text-green-700">Recorded on {done}</p>
      : credit.status === "recorded" ? <p className="text-brand-textMuted">Already recorded</p>
      : credit.status === "unmatched" ? <p className="text-brand-textMuted">No unpaid invoice fits this transfer.</p>
      : <>
        {credit.match && <p>{label(credit.match)} · balance {naira(Number(credit.match.balance_due))}
          {credit.confidence && credit.confidence in why && <span className="text-brand-textMuted"> · {why[credit.confidence as keyof typeof why]}</span>}</p>}
        {!credit.match && <fieldset className="space-y-1">
          <legend className="text-brand-textMuted">
            {credit.confidence === "part_payment" ? "Part payment from this customer?" : "Which invoice is this for?"}
          </legend>
          {credit.candidates.map(c => <label key={c.invoice_id} className="flex min-h-11 items-center gap-2">
            <input type="radio" name={`credit-${credit.index}`} value={c.invoice_id} checked={picked === c.invoice_id}
              onChange={() => setPicked(c.invoice_id)} />
            {label(c)} · balance {naira(Number(c.balance_due))}
          </label>)}
        </fieldset>}
        {extra > 0 && <p className="text-amber-700">This is {naira(extra)} more than the balance. Only the balance will be recorded.</p>}
        <button type="button" disabled={!target || saving} onClick={record}
          className="min-h-11 rounded-lg bg-brand-primary px-4 font-semibold text-white disabled:opacity-50">
          {saving ? "Saving…" : `Record ${naira(target ? Math.min(amount, Number(target.balance_due)) : amount)}`}
        </button>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </>}
  </li>;
}

/** Paste bank alerts or a statement; SuoOps suggests which unpaid invoice each credit pays. */
export function MatchTransfers() {
  const client = useQueryClient();
  const { completed } = useNextStep();
  const [text, setText] = useState("");
  const [recorded, setRecorded] = useState<Record<number, string>>({});
  const match = useMutation({
    mutationFn: async (value: string) => (await apiClient.post<MatchResult>("/invoices/match-transfers", { text: value })).data,
    onSuccess: () => setRecorded({}),
  });
  const recordOne = async (credit: Credit, invoice: Candidate, notify = true) => {
    const amount = Math.min(Number(credit.amount), Number(invoice.balance_due));
    await apiClient.post(`/invoices/${invoice.invoice_id}/payments`, { amount: amount.toFixed(2), source_text: credit.text });
    setRecorded(current => ({ ...current, [credit.index]: invoice.display_number ?? invoice.invoice_id }));
    void client.invalidateQueries({ queryKey: ["invoices"] });
    void client.invalidateQueries({ queryKey: ["invoice", invoice.invoice_id] });
    if (notify) completed("transfers_matched");
  };
  const exact = match.data?.credits.filter(c => c.status === "matched" && c.match && !recorded[c.index]) ?? [];
  const [bulk, setBulk] = useState("");
  const recordExact = async () => {
    setBulk("");
    let failed = 0;
    for (const credit of exact) {
      try { await recordOne(credit, credit.match!, false); } catch { failed += 1; }
    }
    if (failed < exact.length) completed("transfers_matched");
    if (failed) setBulk(`${failed} couldn't be saved. Try them one by one.`);
  };
  const loadFile = async (file: File | undefined) => { if (file) setText(await file.text()); };

  return <div className="space-y-4">
    <p className="text-sm text-brand-textMuted">
      Paste bank alerts, your bank app history or a statement (CSV). Only money in is used. Check the money is in your bank app before you record it.
    </p>
    <label className="block text-sm font-semibold" htmlFor="match-text">Bank transfers</label>
    <textarea id="match-text" value={text} onChange={e => setText(e.target.value)} rows={8} maxLength={50000}
      placeholder="TRF FROM ADEBAYO O. SUO-7K2Q  ₦15,000.00"
      className="w-full rounded-lg border border-brand-border p-3 text-sm" />
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={!text.trim() || match.isPending} onClick={() => match.mutate(text)}
        className="min-h-11 rounded-lg bg-brand-primary px-4 font-semibold text-white disabled:opacity-50">
        {match.isPending ? "Matching…" : "Match transfers"}
      </button>
      <label className="min-h-11 cursor-pointer content-center text-sm underline">
        Upload CSV
        <input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={e => loadFile(e.target.files?.[0])} />
      </label>
    </div>
    {match.isError && <p role="alert" className="text-sm text-red-700">Couldn&apos;t read those transfers. Try again.</p>}
    {match.data && <section aria-label="Matches" className="space-y-3">
      <p className="text-sm">
        {match.data.credits.length === 0 ? "No money-in amounts found." : `${match.data.credits.length} transfers found.`}{" "}
        <Link className="underline" href="/dashboard/invoices?status=pending">
          {match.data.unpaid.count} unpaid invoices · {naira(Number(match.data.unpaid.total))} owed
        </Link>
      </p>
      {exact.length > 1 && <button type="button" onClick={recordExact}
        className="min-h-11 rounded-lg border border-brand-primary px-4 font-semibold text-brand-primary">
        Record all {exact.length} exact matches
      </button>}
      {bulk && <p role="alert" className="text-sm text-red-700">{bulk}</p>}
      <ul className="space-y-2">
        {match.data.credits.map(credit => <CreditRow key={credit.index} credit={credit} done={recorded[credit.index]} onRecord={recordOne} />)}
      </ul>
    </section>}
  </div>;
}
