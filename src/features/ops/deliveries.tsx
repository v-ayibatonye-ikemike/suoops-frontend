"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { formatNaira } from "@/features/stays/dates";
import { useTeamRole } from "@/features/settings/use-team-role";

import {
  clearCod, confirmInvoicePaid, getDeliveries, getOpsSettings, invoiceMerchant, opsError, resendCode, setCod,
} from "./api";
import type { Delivery } from "./types";

const SENT_VIA: Record<string, string> = { whatsapp: "WhatsApp", email: "email", whatsapp_code: "WhatsApp" };

export function DeliveriesList() {
  const { isAdmin } = useTeamRole();
  const deliveries = useQuery({ queryKey: ["ops-deliveries"], queryFn: getDeliveries });
  const settings = useQuery({ queryKey: ["ops-settings"], queryFn: getOpsSettings, enabled: isAdmin });
  if (deliveries.isLoading) return <p className="text-sm text-brand-textMuted">Loading deliveries…</p>;
  if (deliveries.isError) return <p role="alert" className="text-sm text-rose-900">{opsError(deliveries.error, "Couldn't load deliveries.")}</p>;
  const rows = deliveries.data ?? [];
  if (!rows.length) {
    return <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm">
      <p className="font-semibold">No deliveries to send right now.</p>
      <p className="mt-1 text-brand-textMuted">Orders set to delivery show here once the invoice is sent.</p>
    </div>;
  }
  return <ul className="space-y-3">
    {rows.map(row => <li key={row.id}><DeliveryCard row={row} canManage={isAdmin}
      codeDefault={settings.data?.delivery_code_default ?? false} /></li>)}
  </ul>;
}

function DeliveryCard({ row, canManage, codeDefault }: { row: Delivery; canManage: boolean; codeDefault: boolean }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["ops-deliveries"] });
  const remove = useMutation({
    mutationFn: () => clearCod(row.id),
    onSuccess: () => { setMessage("Cash on delivery removed."); void refresh(); },
    onError: (err) => setMessage(opsError(err, "Couldn't remove it.")),
  });
  const resend = useMutation({
    mutationFn: () => resendCode(row.id),
    onSuccess: (data) => {
      setMessage(`New code sent to the receiver${data.code_sent_via ? ` by ${SENT_VIA[data.code_sent_via] ?? data.code_sent_via}` : ""}.`);
      void refresh();
    },
    onError: (err) => setMessage(opsError(err, "Couldn't send a new code.")),
  });
  const confirm = useMutation({
    mutationFn: () => confirmInvoicePaid(row.invoice_id as string),
    onSuccess: () => { setMessage("Payment confirmed on the invoice."); void refresh(); },
    onError: (err) => setMessage(opsError(err, "Couldn't confirm the payment.")),
  });
  const bill = useMutation({
    mutationFn: () => invoiceMerchant(row.merchant?.id as number),
    onSuccess: (data) => {
      setMessage(`Invoice ${data.invoice_id} for ${formatNaira(data.amount)} sent to the merchant `
        + `(SuoOps fee ${formatNaira(data.suoops_fee)}).`);
      void refresh();
    },
    onError: (err) => setMessage(opsError(err, "Couldn't invoice the merchant.")),
  });
  const billMerchant = () => {
    if (window.confirm("Send the merchant one invoice for all their jobs not invoiced yet? "
      + "The normal SuoOps invoice fee applies.")) bill.mutate();
  };
  const done = row.stage === "completed" || Boolean(row.collected);
  return <article className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold">{row.customer_name || `Delivery #${row.id}`}</p>
        {row.merchant && <p className="text-xs text-violet-900">For {row.merchant.name}</p>}
        {row.delivery_address && <p className="text-sm text-brand-textMuted">{row.delivery_address}</p>}
      </div>
      <span className="shrink-0 text-sm font-semibold">{formatNaira(row.amount)}</span>
    </div>
    <div className="flex flex-wrap gap-1.5 text-xs font-medium">
      {row.cod_amount && <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-900">Collect {formatNaira(row.cod_amount)}</span>}
      {row.code_required && <span className="rounded-full bg-sky-50 px-2 py-1 text-sky-900">
        {row.code_verified ? "Code checked" : row.code_locked ? "Code locked" : "Delivery code"}
      </span>}
      {row.rider_name && <span className="rounded-full bg-slate-100 px-2 py-1">Rider: {row.rider_name}</span>}
      {!row.is_merchant_job && row.balance_due && Number(row.balance_due) > 0 && <span className="rounded-full bg-slate-100 px-2 py-1">
        Still owed {formatNaira(row.balance_due)}
      </span>}
    </div>
    {row.collected && <p className="text-sm">
      Rider collected <strong>{formatNaira(row.collected.amount)}</strong> by {row.collected.method}
      {row.variance && Number(row.variance) !== 0 && <span className={Number(row.variance) < 0 ? " text-rose-800" : " text-amber-800"}>
        {" "}({Number(row.variance) < 0 ? "short by" : "over by"} {formatNaira(Math.abs(Number(row.variance)))})
      </span>}
    </p>}
    {canManage && row.invoice_id && row.invoice_status === "awaiting_confirmation" && <div
      className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      <span className="flex-1">Rider confirmed the payment. Check you got it, then confirm it on the invoice.</span>
      <button type="button" disabled={confirm.isPending} onClick={() => confirm.mutate()}
        className="min-h-11 rounded-xl bg-brand-evergreen px-3 font-semibold text-white disabled:opacity-50">Confirm payment</button>
    </div>}
    {row.dispatch_blocked && !done && <div role="status"
      className="flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
      <span className="flex-1">{row.fee_invoice_id ? row.dispatch_blocked : "Invoice merchant before dispatch."}</span>
      {canManage && !row.fee_invoice_id && row.merchant && <button type="button" disabled={bill.isPending}
        onClick={billMerchant}
        className="min-h-11 rounded-xl bg-brand-evergreen px-3 font-semibold text-white disabled:opacity-50">Invoice merchant</button>}
    </div>}
    {!row.rider_url && !done && <p className="text-sm text-brand-textMuted">
      No rider link yet. <Link className="font-semibold text-brand-jadeText underline" href="/dashboard/storefront/orders#active-orders-title">Create one on the order</Link>
    </p>}
    {canManage && !done && <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => setEditing(value => !value)} aria-expanded={editing}
        className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold">
        {row.cod_amount || row.code_required ? "Change cash on delivery" : "Set cash on delivery"}
      </button>
      {row.code_required && <button type="button" disabled={resend.isPending} onClick={() => resend.mutate()}
        className="min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50">Send a new code</button>}
      {(row.cod_amount || row.code_required) && <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()}
        className="min-h-11 rounded-xl px-3 text-sm font-semibold text-rose-800 disabled:opacity-50">Remove</button>}
    </div>}
    {editing && <CodForm row={row} codeDefault={codeDefault} onDone={(text) => { setEditing(false); setMessage(text); void refresh(); }} />}
    {message && <p role="status" className="text-sm">{message}</p>}
  </article>;
}

function CodForm({ row, codeDefault, onDone }: { row: Delivery; codeDefault: boolean; onDone: (message: string) => void }) {
  const [cod, setCodOn] = useState(true);
  const [amount, setAmount] = useState(row.cod_amount ? String(Number(row.cod_amount)) : "");
  const [code, setCode] = useState(row.code_required || codeDefault);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => setCod(row.id, { cod, amount: cod && amount ? amount : null, require_code: code }),
    onSuccess: (data) => onDone([
      "Saved.",
      data.receiver_invoice_sent && `Invoice ${data.receiver_invoice_sent} sent to the receiver${data.receiver_invoice_fee
        ? ` (SuoOps fee ${formatNaira(data.receiver_invoice_fee)})` : ""}.`,
      data.balance_invoice_sent && `Balance invoice sent to the receiver${data.balance_invoice_fee
        ? ` (SuoOps fee ${formatNaira(data.balance_invoice_fee)})` : ""}.`,
      data.code_sent_via && `The receiver got their delivery code by ${SENT_VIA[data.code_sent_via] ?? data.code_sent_via}.`,
    ].filter(Boolean).join(" ")),
    onError: (err) => setError(opsError(err, "Couldn't save. Try again.")),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    save.mutate();
  };
  const hint = row.is_merchant_job
    ? "What the receiver pays for the goods. We'll send the receiver an invoice for this amount; the normal SuoOps invoice fee applies."
    : row.balance_invoice_fee
      ? `We'll create the balance invoice and send it to the receiver so they can pay at the door. The normal SuoOps invoice fee applies (${formatNaira(row.balance_invoice_fee)}).`
      : "Leave empty to collect what the open invoice still owes (not more).";
  return <form onSubmit={submit} className="space-y-3 rounded-xl bg-slate-50 p-3 text-sm" aria-label="Cash on delivery">
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" checked={cod} onChange={event => setCodOn(event.target.checked)} className="h-5 w-5" />
      Rider collects payment at drop-off
    </label>
    {cod && <label className="block">
      Amount to collect (₦)
      <input inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value.replace(/[^\d.]/g, ""))}
        placeholder={row.balance_due ?? ""} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3" />
      <span className="text-xs text-brand-textMuted">{hint}</span>
    </label>}
    <label className="flex min-h-11 items-center gap-3">
      <input type="checkbox" checked={code} onChange={event => setCode(event.target.checked)} className="h-5 w-5" />
      Send the receiver a 4-digit code the rider must enter
    </label>
    {error && <p role="alert" className="text-rose-900">{error}</p>}
    <button type="submit" disabled={save.isPending || (!cod && !code)}
      className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">Save</button>
  </form>;
}
