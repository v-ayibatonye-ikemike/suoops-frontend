"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/client";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import type { InvoiceDetail } from "./use-invoice-detail";

type Payment = { id: number; amount: string; note: string | null; matched: boolean; created_at: string };

const naira = (value: number) => `₦${value.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function errorDetail(error: unknown) {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  return typeof detail === "string" ? detail : "Couldn't save the payment. Try again.";
}

/** Money received so far on a manual invoice; the final payment marks it paid. */
export function PartPayments({ invoice }: { invoice: InvoiceDetail }) {
  const client = useQueryClient();
  const { completed } = useNextStep();
  const open = invoice.status === "pending" || invoice.status === "awaiting_confirmation";
  const paid = Number(invoice.amount_paid ?? 0);
  const balance = Number(invoice.balance_due ?? (open ? invoice.amount : 0));
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const payments = useQuery({
    queryKey: ["invoice-payments", invoice.invoice_id],
    queryFn: async () => (await apiClient.get<Payment[]>(`/invoices/${invoice.invoice_id}/payments`)).data,
    enabled: paid > 0,
    retry: false,
  });
  const refresh = (updated: InvoiceDetail) => {
    client.setQueryData(["invoice", invoice.invoice_id], (current: InvoiceDetail | undefined) => ({ ...current, ...updated }));
    void client.invalidateQueries({ queryKey: ["invoice-payments", invoice.invoice_id] });
    void client.invalidateQueries({ queryKey: ["invoices"] });
  };
  const record = useMutation({
    mutationFn: async (value: number) => (await apiClient.post<InvoiceDetail>(
      `/invoices/${invoice.invoice_id}/payments`, { amount: value.toFixed(2), note: note.trim() || undefined },
    )).data,
    onSuccess: updated => {
      setAmount(""); setNote(""); refresh(updated);
      completed("payment_recorded", { invoiceId: invoice.invoice_id });
    },
  });
  const remove = useMutation({
    mutationFn: async (id: number) => (await apiClient.delete<InvoiceDetail>(`/invoices/${invoice.invoice_id}/payments/${id}`)).data,
    onSuccess: refresh,
  });
  if (!open && paid <= 0) return null;
  const entered = amount.trim() === "" ? balance : Number(amount);
  const invalid = !Number.isFinite(entered) || entered <= 0 || entered > balance
    || Math.round(entered * 100) / 100 !== entered;
  return <section aria-labelledby="part-payments-title" className="space-y-3 rounded-lg border border-brand-border p-4 text-sm">
    <h3 id="part-payments-title" className="font-semibold text-brand-text">Payments received</h3>
    {paid > 0 && <p>Paid so far <strong>{naira(paid)}</strong> · Balance due <strong>{naira(balance)}</strong></p>}
    {payments.data && payments.data.length > 0 && <ul className="divide-y divide-brand-border">
      {payments.data.map(payment => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span>
          {naira(Number(payment.amount))} · {new Date(payment.created_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
          {payment.note && ` · ${payment.note}`}
        </span>
        {open && <button type="button" className="min-h-11 underline" disabled={remove.isPending}
          onClick={() => { if (window.confirm(`Remove the ${naira(Number(payment.amount))} payment?`)) remove.mutate(payment.id); }}>
          Remove
        </button>}
      </li>)}
    </ul>}
    {open && <form className="space-y-2" onSubmit={event => { event.preventDefault(); if (!invalid) record.mutate(entered); }}>
      <p className="text-brand-textMuted">Got part of the money? Record what arrived; the invoice stays open for the balance. Check it&apos;s in your bank account first.</p>
      <div className="flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="part-payment-amount">Amount received (₦)</label>
        <input id="part-payment-amount" inputMode="decimal" placeholder={`Amount (up to ${naira(balance)})`} value={amount}
          onChange={event => setAmount(event.target.value)} className="min-h-11 flex-1 rounded-lg border border-brand-border px-3" />
        <label className="sr-only" htmlFor="part-payment-note">Note</label>
        <input id="part-payment-note" placeholder="Note (optional)" maxLength={200} value={note}
          onChange={event => setNote(event.target.value)} className="min-h-11 flex-1 rounded-lg border border-brand-border px-3" />
        <button type="submit" disabled={invalid || record.isPending}
          className="min-h-11 rounded-lg border border-emerald-600 px-4 font-semibold text-emerald-700 disabled:opacity-50">
          {record.isPending ? "Saving…" : entered === balance ? "Record full balance" : "Record payment"}
        </button>
      </div>
      {amount.trim() !== "" && invalid && <p role="alert" className="text-rose-700">Enter an amount up to {naira(balance)}.</p>}
    </form>}
    {(record.isError || remove.isError) && <p role="alert" className="text-rose-700">{errorDetail(record.error ?? remove.error)}</p>}
  </section>;
}
