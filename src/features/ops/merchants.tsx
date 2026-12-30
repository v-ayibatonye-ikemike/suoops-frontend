"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { formatNaira } from "@/features/stays/dates";
import { useTeamRole } from "@/features/settings/use-team-role";

import {
  bulkDeliveries, createMerchant, downloadStatementCsv, getMerchants, getStatement, invoiceMerchant, opsError,
  updateMerchant,
} from "./api";
import { lagosToday } from "./labels";
import type { BulkResult, Merchant, MerchantInvoice, Statement } from "./types";

export function MerchantsList() {
  const { isAdmin } = useTeamRole();
  const merchants = useQuery({ queryKey: ["ops-merchants"], queryFn: getMerchants });
  return <div className="space-y-4">
    {isAdmin && <NewMerchant />}
    {merchants.isLoading && <p className="text-sm text-brand-textMuted">Loading…</p>}
    {merchants.isError && <p role="alert" className="text-sm text-rose-900">{opsError(merchants.error, "Couldn't load merchants.")}</p>}
    {merchants.data?.merchants.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm">
      No merchants yet. Add the sellers you deliver for.
    </p>}
    <ul className="space-y-2">
      {merchants.data?.merchants.map(merchant => <li key={merchant.id}>
        <Link href={`/dashboard/deliveries/merchants/${merchant.id}`}
          className="flex min-h-14 items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <span>
            <span className="block font-semibold">{merchant.name}</span>
            {merchant.phone && <span className="text-sm text-brand-textMuted">{merchant.phone}</span>}
          </span>
          {merchant.default_fee && <span className="text-sm">Fee {formatNaira(merchant.default_fee)}</span>}
        </Link>
      </li>)}
    </ul>
  </div>;
}

function NewMerchant() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", pickup_address: "", default_fee: "" });
  const [error, setError] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => createMerchant({
      name: form.name, phone: form.phone || null, pickup_address: form.pickup_address || null,
      default_fee: form.default_fee || null,
    }),
    onSuccess: () => {
      setForm({ name: "", phone: "", pickup_address: "", default_fee: "" });
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["ops-merchants"] });
    },
    onError: (err) => setError(opsError(err, "Couldn't add the merchant.")),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    create.mutate();
  };
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)}
      className="min-h-11 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white">Add a merchant</button>;
  }
  const field = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <label className="block">
      {label}
      <input {...props} value={form[key]} onChange={event => setForm({ ...form, [key]: event.target.value })}
        className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3" />
    </label>;
  return <form onSubmit={submit} aria-label="Add a merchant" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
    {field("name", "Business name", { required: true, maxLength: 120 })}
    {field("phone", "Phone (optional)", { inputMode: "tel", maxLength: 24 })}
    {field("pickup_address", "Pickup address (optional)", { maxLength: 200 })}
    {field("default_fee", "Usual delivery fee (₦, optional)", { inputMode: "decimal" })}
    {error && <p role="alert" className="text-rose-900">{error}</p>}
    <div className="flex gap-2">
      <button type="submit" disabled={create.isPending}
        className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">Save merchant</button>
      <button type="button" onClick={() => setOpen(false)} className="min-h-11 rounded-xl border border-slate-300 px-4">Cancel</button>
    </div>
  </form>;
}

function monthStart(today: string): string {
  return `${today.slice(0, 8)}01`;
}

export function MerchantStatement({ merchantId }: { merchantId: number }) {
  const { isAdmin } = useTeamRole();
  const today = lagosToday();
  const [start, setStart] = useState(monthStart(today));
  const [end, setEnd] = useState(today);
  const [csvError, setCsvError] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["ops-statement", merchantId, start, end],
    queryFn: () => getStatement(merchantId, start, end),
  });
  const data = query.data;
  const download = async () => {
    setCsvError(null);
    try {
      await downloadStatementCsv(merchantId, start, end);
    } catch (err) {
      setCsvError(opsError(err, "Couldn't download the statement."));
    }
  };
  return <div className="space-y-4">
    {data && <div>
      <h1 className="text-2xl font-bold">{data.merchant.name}</h1>
      {data.merchant.pickup_address && <p className="text-sm text-brand-textMuted">Pickup: {data.merchant.pickup_address}</p>}
    </div>}
    {isAdmin && data && <MerchantBilling merchantId={merchantId} statement={data} start={start} end={end} />}
    {isAdmin && <BulkAdd merchantId={merchantId} />}
    <section aria-labelledby="statement-title" className="space-y-3">
      <h2 id="statement-title" className="text-lg font-semibold">Statement</h2>
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label>From<input type="date" value={start} max={end} onChange={event => setStart(event.target.value || start)}
          className="mt-1 block min-h-11 rounded-xl border border-slate-300 px-3" /></label>
        <label>To<input type="date" value={end} min={start} max={today} onChange={event => setEnd(event.target.value || end)}
          className="mt-1 block min-h-11 rounded-xl border border-slate-300 px-3" /></label>
        <button type="button" onClick={() => void download()}
          className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold">Download CSV</button>
      </div>
      {csvError && <p role="alert" className="text-sm text-rose-900">{csvError}</p>}
      {query.isError && <p role="alert" className="text-sm text-rose-900">{opsError(query.error, "Couldn't load the statement.")}</p>}
      {data && <>
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs">Delivered</dt>
            <dd className="text-lg font-bold">{data.totals.delivered} of {data.totals.deliveries}</dd></div>
          <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs">Cash collected</dt>
            <dd className="text-lg font-bold">{formatNaira(data.totals.cod_collected)}</dd></div>
          <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs">Your fees</dt>
            <dd className="text-lg font-bold">{formatNaira(data.totals.fees)}</dd></div>
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-900"><dt className="text-xs">To pay the merchant</dt>
            <dd className="text-lg font-bold">{formatNaira(data.totals.net_to_remit)}</dd></div>
        </dl>
        {data.items.length === 0 ? <p className="text-sm text-brand-textMuted">No deliveries in these dates.</p>
          : <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white text-sm">
            {data.items.map(item => <li key={item.request_id} className="space-y-0.5 p-3">
              <div className="flex justify-between gap-2">
                <span className="font-medium">{item.receiver || item.receiver_phone || `#${item.request_id}`}</span>
                <span>{item.status}</span>
              </div>
              <p className="text-brand-textMuted">{item.date}{item.address ? ` · ${item.address}` : ""}</p>
              <p>
                {item.cod_amount ? `Collect ${formatNaira(item.cod_amount)}` : "No cash to collect"}
                {item.collected !== null && ` · collected ${formatNaira(item.collected)}${item.method ? ` by ${item.method}` : ""}`}
                {` · fee ${formatNaira(item.fee_charged)}`}
              </p>
              {item.delivered && <p className={item.fee_invoice_id ? "text-xs text-emerald-800" : "text-xs text-amber-900"}>
                {item.fee_invoice_id ? `Invoiced (${item.fee_invoice_id})` : "Not invoiced yet"}
              </p>}
            </li>)}
          </ul>}
      </>}
    </section>
  </div>;
}

function BulkAdd({ merchantId }: { merchantId: number }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<BulkResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const run = useMutation({
    mutationFn: (dryRun: boolean) => bulkDeliveries(merchantId, text, dryRun),
    onSuccess: (result, dryRun) => {
      if (!dryRun && result.created.length) {
        const failed = result.receiver_invoice_errors?.length ?? 0;
        setMessage([
          `${result.created.length} deliveries added. Find them under Deliveries & cash.`,
          result.receiver_invoices ? `${result.receiver_invoices} receivers got an invoice for their cash on delivery `
            + "(normal SuoOps invoice fee each)." : "",
          failed ? `${failed} receiver invoice${failed === 1 ? "" : "s"} couldn't be sent: ${result.receiver_invoice_errors?.[0].error} `
            + "Set cash on delivery again on those deliveries." : "",
          "Invoice the merchant before dispatch.",
        ].filter(Boolean).join(" "));
        setText("");
        setPreview(null);
        void queryClient.invalidateQueries({ queryKey: ["ops-statement", merchantId] });
        void queryClient.invalidateQueries({ queryKey: ["ops-deliveries"] });
      } else {
        setPreview(result);
      }
    },
    onError: (err) => setMessage(opsError(err, "Couldn't read these deliveries.")),
  });
  const check = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    run.mutate(true);
  };
  return <details className="rounded-2xl border border-slate-200 bg-white p-4">
    <summary className="min-h-10 cursor-pointer font-semibold">Add deliveries in bulk</summary>
    <form onSubmit={check} className="mt-3 space-y-3 text-sm">
      <label className="block">
        Paste one delivery per line: address, receiver phone, cash to collect, fee. Copying from a spreadsheet works too.
        <textarea required rows={6} value={text} onChange={event => { setText(event.target.value); setPreview(null); }}
          placeholder={"12 Allen Avenue Ikeja, 08031234567, 15000, 2000\n5 Admiralty Way Lekki, 08098765432, 0, 2500"}
          className="mt-1 block w-full rounded-xl border border-slate-300 p-3 font-mono text-sm" />
      </label>
      <button type="submit" disabled={run.isPending || !text.trim()}
        className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold disabled:opacity-50">Check</button>
      {preview && <div className="space-y-2">
        {preview.errors.length > 0 ? <ul role="alert" className="space-y-1 text-rose-900">
          {preview.errors.map(item => <li key={`${item.line}-${item.error}`}>{item.line ? `Line ${item.line}: ` : ""}{item.error}</li>)}
        </ul> : <>
          <p>{preview.rows.length} deliveries ready to add:</p>
          <ul className="max-h-60 space-y-1 overflow-y-auto">
            {preview.rows.map(row => <li key={row.line} className="rounded-lg bg-slate-50 p-2">
              {row.address} · {row.phone}{row.cod_amount ? ` · collect ${formatNaira(row.cod_amount)}` : ""}
              {row.fee ? ` · fee ${formatNaira(row.fee)}` : ""}
            </li>)}
          </ul>
          <button type="button" disabled={run.isPending} onClick={() => run.mutate(false)}
            className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
            Add {preview.rows.length} deliveries
          </button>
        </>}
      </div>}
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}

/** Every sale goes through a SuoOps invoice: bill the merchant for delivered jobs, by hand or weekly. */
function MerchantBilling({ merchantId, statement, start, end }: {
  merchantId: number; statement: Statement; start: string; end: string;
}) {
  const queryClient = useQueryClient();
  const merchants = useQuery({ queryKey: ["ops-merchants"], queryFn: getMerchants });
  const [result, setResult] = useState<MerchantInvoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const merchant: Merchant = merchants.data?.merchants.find(m => m.id === merchantId) ?? statement.merchant;
  const feeFrom = merchants.data?.invoice_fee_from;
  const { deliveries_not_invoiced: count, fees_not_invoiced: unbilled, invoice_fee: fee } = statement.totals;
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["ops-statement", merchantId] });
    void queryClient.invalidateQueries({ queryKey: ["ops-merchants"] });
    void queryClient.invalidateQueries({ queryKey: ["ops-board"] });
  };
  const bill = useMutation({
    mutationFn: () => invoiceMerchant(merchantId, { start, end }),
    onSuccess: (data) => { setResult(data); refresh(); },
    onError: (err) => setError(opsError(err, "Couldn't create the invoice.")),
  });
  const auto = useMutation({
    mutationFn: (on: boolean) => updateMerchant(merchantId, { auto_invoice: on }),
    onSuccess: refresh,
    onError: (err) => setError(opsError(err, "Couldn't save.")),
  });
  const send = () => {
    setError(null);
    setResult(null);
    const confirmText = `Send ${merchant.name} one invoice for ${count} ${count === 1 ? "delivery" : "deliveries"} `
      + `(${formatNaira(unbilled)})? It goes to them by WhatsApp/email with your bank details or pay link. `
      + `The normal SuoOps invoice fee applies${fee ? ` (${formatNaira(fee)})` : ""}.`;
    if (window.confirm(confirmText)) bill.mutate();
  };
  return <section aria-labelledby="billing-title" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
    <h2 id="billing-title" className="text-lg font-semibold">Invoice the merchant</h2>
    {count > 0 ? <p>
      <strong>{count}</strong> delivered {count === 1 ? "job" : "jobs"} not invoiced yet ({formatNaira(unbilled)} in fees).
      {fee && ` SuoOps invoice fee: ${formatNaira(fee)}.`}
    </p> : <p className="text-brand-textMuted">Every delivered job in these dates is on an invoice.</p>}
    <button type="button" disabled={bill.isPending || count === 0} onClick={send}
      className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
      Invoice merchant
    </button>
    {result && <p role="status" className="text-emerald-900">
      Invoice {result.invoice_id} for {formatNaira(result.amount)} sent{result.sent_to.length ? ` by ${result.sent_to.join(" and ")}` : ""}.
      {` SuoOps fee ${formatNaira(result.suoops_fee)}.`}
      {result.remaining > 0 && ` ${result.remaining} more will go on the next invoice.`}
    </p>}
    <label className="flex min-h-11 items-start gap-3">
      <input type="checkbox" className="mt-1 h-5 w-5" checked={merchant.auto_invoice} disabled={auto.isPending}
        onChange={event => auto.mutate(event.target.checked)} />
      <span>
        Send this merchant an invoice every Monday morning for last week&apos;s deliveries
        <span className="block text-xs text-brand-textMuted">
          Each invoice is a normal SuoOps invoice and pays the usual fee{feeFrom ? ` (from ${formatNaira(feeFrom)})` : ""}.
          Free deliveries go on it too. Cancelling an invoice doesn&apos;t refund the fee.
        </span>
      </span>
    </label>
    {error && <p role="alert" className="text-rose-900">{error}</p>}
  </section>;
}
