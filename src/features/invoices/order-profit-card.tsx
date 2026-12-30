"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { addOrderCost, getOrderProfit } from "@/api/order-costs";
import { getApiErrorMessage } from "@/api/errors";
import { invalidateSalesQueries } from "./invalidate-sales-queries";

const naira = (value: string | number) => `₦${Number(value).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const COST_TYPES = [
  { value: "transport", label: "Delivery / fuel" },
  { value: "supplies", label: "Materials" },
  { value: "staff_wages", label: "Labour" },
  { value: "other", label: "Other" },
];

export function useOrderProfit(invoiceId: string, enabled = true) {
  return useQuery({
    queryKey: ["order-profit", invoiceId],
    queryFn: () => getOrderProfit(invoiceId),
    retry: false,
    enabled,
  });
}

/** Revenue, linked costs and profit for one sale/order, plus "Add a cost for this order". */
export function OrderProfitCard({ invoiceId, embedded = false }: { invoiceId: string; embedded?: boolean }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("transport");
  const profit = useOrderProfit(invoiceId);
  const add = useMutation({
    mutationFn: () => addOrderCost(invoiceId, {
      amount: Number(amount),
      category,
      description: description.trim() || undefined,
      expense_date: new Date().toISOString().slice(0, 10),
    }),
    onSuccess: (data) => {
      client.setQueryData(["order-profit", invoiceId], data);
      invalidateSalesQueries(client);
      setAmount("");
      setDescription("");
      setOpen(false);
    },
  });

  const data = profit.data;
  if (profit.isError || !data || !Array.isArray(data.costs) || !Array.isArray(data.invoice_ids)) return null;
  const value = Number(data.profit);

  return (
    <section className={embedded ? "" : "rounded-lg border border-brand-border bg-white p-4"} aria-labelledby={`profit-${invoiceId}`}>
      <h3 id={`profit-${invoiceId}`} className={embedded ? "sr-only" : "text-xs font-semibold uppercase tracking-wide text-brand-textMuted"}>
        Profit on this order
      </h3>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
        <div><dt className="text-brand-textMuted">Revenue</dt><dd className="font-semibold">{naira(data.revenue)}</dd></div>
        <div><dt className="text-brand-textMuted">Costs</dt><dd className="font-semibold">{naira(data.costs_total)}</dd></div>
        <div><dt className="text-brand-textMuted">Profit</dt>
          <dd className={`font-semibold ${value >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{naira(data.profit)}</dd></div>
      </dl>
      {data.invoice_ids.length > 1 && <p className="mt-1 text-xs text-brand-textMuted">Includes the deposit and balance invoices.</p>}
      {data.costs.length > 0 && (
        <ul className="mt-3 divide-y text-sm" aria-label="Costs for this order">
          {data.costs.map((cost) => (
            <li key={cost.id} className="flex justify-between gap-2 py-1.5">
              <span>{cost.description || cost.category}{cost.is_draft ? " (draft)" : ""}</span>
              <span>{naira(cost.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="text-sm">Amount (₦)
              <input type="number" min="0.01" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)}
                className="mt-1 block min-h-11 w-full rounded border px-2" />
            </label>
            <label className="text-sm">What for?
              <input type="text" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)}
                placeholder="Delivery fee, fuel, materials…" className="mt-1 block min-h-11 w-full rounded border px-2" />
            </label>
            <label className="text-sm">Type
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 block min-h-11 w-full rounded border px-2">
                {COST_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </label>
          </div>
          {add.isError && <p role="alert" className="text-sm text-rose-800">{getApiErrorMessage(add.error, "Could not save this cost. Try again.")}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={add.isPending} className="min-h-11 rounded-lg bg-brand-jade px-4 text-sm font-semibold text-white disabled:opacity-50">
              {add.isPending ? "Saving…" : "Save cost"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-3 text-sm">Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="mt-3 min-h-11 text-sm font-semibold text-brand-teal underline">
          + Add a cost for this order
        </button>
      )}
      <p className="mt-1 text-xs text-brand-textMuted">Costs are saved as expenses and counted once in your tax totals.</p>
    </section>
  );
}
