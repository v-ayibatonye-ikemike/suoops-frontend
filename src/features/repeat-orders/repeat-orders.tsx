"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/api/client";
import { getApiErrorMessage } from "@/api/errors";
import {
  createRepeat, lagosDate, listRepeats, naira, previewRepeat, repeatKeys, updateRepeat,
  type RepeatInput, type RepeatItemInput, type RepeatOrder,
} from "@/api/repeat-orders";
import { REPEAT_LABELS, type RepeatInterval } from "@/features/item-options/types";
import type { ProductListResponse } from "@/features/inventory/types";

type Line = { productId: string; quantity: string };
export type RepeatDraft = {
  customerName: string; phone: string; email: string; interval: RepeatInterval; firstRunOn: string;
  fulfilment: "" | "pickup" | "delivery"; address: string; lines: Line[];
};

export const lagosToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

const emptyDraft = (): RepeatDraft => ({
  customerName: "", phone: "", email: "", interval: "weekly", firstRunOn: lagosToday(),
  fulfilment: "", address: "", lines: [{ productId: "", quantity: "1" }],
});

export function draftItems(draft: RepeatDraft): RepeatItemInput[] {
  return draft.lines
    .filter(line => line.productId && Number(line.quantity) >= 1)
    .map(line => ({ product_id: Number(line.productId), quantity: Math.min(50, Math.floor(Number(line.quantity))) }));
}

export function toRepeatInput(draft: RepeatDraft): RepeatInput {
  return {
    customer_name: draft.customerName.trim(),
    customer_phone: draft.phone.trim() || null,
    customer_email: draft.email.trim() || null,
    fulfilment_method: draft.fulfilment || null,
    delivery_address: draft.fulfilment === "delivery" ? draft.address.trim() || null : null,
    interval: draft.interval,
    first_run_on: draft.firstRunOn,
    items: draftItems(draft),
  };
}

const STATUS_LABEL = { pending: "Waiting for first invoice", active: "Active", paused: "Paused", stopped: "Stopped" } as const;
export const PENDING_NOTE = "Starts when you send the first invoice.";

export function RepeatOrders() {
  const client = useQueryClient();
  const [draft, setDraft] = useState<RepeatDraft | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const repeats = useQuery({ queryKey: repeatKeys.all, queryFn: listRepeats });
  const products = useQuery({
    queryKey: ["repeat-orders", "products"],
    queryFn: async () => (await apiClient.get<ProductListResponse>("/inventory/products?page_size=100")).data.products,
    enabled: draft !== null,
  });
  const itemsKey = draft ? JSON.stringify(draftItems(draft)) : "[]";
  const [debouncedKey, setDebouncedKey] = useState(itemsKey);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKey(itemsKey), 400);
    return () => clearTimeout(timer);
  }, [itemsKey]);
  const preview = useQuery({
    queryKey: ["repeat-orders", "preview", debouncedKey],
    queryFn: () => previewRepeat(JSON.parse(debouncedKey) as RepeatItemInput[]),
    enabled: draft !== null && debouncedKey !== "[]",
  });
  const create = useMutation({
    mutationFn: (value: RepeatDraft) => createRepeat(toRepeatInput(value)),
    onSuccess: (repeat) => {
      setDraft(null);
      setCreated(repeat.url);
      void client.invalidateQueries({ queryKey: repeatKeys.all });
    },
  });
  const set = (key: keyof RepeatDraft) => (event: { target: { value: string } }) =>
    setDraft(current => current && { ...current, [key]: event.target.value });
  const setLine = (index: number, patch: Partial<Line>) =>
    setDraft(current => current && { ...current, lines: current.lines.map((line, i) => (i === index ? { ...line, ...patch } : line)) });
  const field = "min-h-11 w-full rounded-xl border border-slate-300 px-3 font-normal";
  const fee = preview.data?.fee;

  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront">← My Storefront</Link>
    <h1 className="text-2xl font-bold">Repeat orders</h1>
    <p className="text-sm">
      For regulars who buy the same thing every day, week or month. On each date SuoOps creates the order and sends the
      customer its invoice by WhatsApp or email. They can skip or stop from their link.
      Repeats a customer asks for in your store start when you send their first invoice (or when they pay it online).
    </p>
    {created && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm">
      Repeat saved. The customer&apos;s link: <a className="break-all font-semibold underline" href={created}>{created}</a>
    </p>}
    {!draft && <button type="button" onClick={() => { create.reset(); setCreated(null); setDraft(emptyDraft()); }}
      className="min-h-12 rounded-xl bg-brand-evergreen px-4 font-semibold text-white">Set up a repeat order</button>}

    {draft && <form className="space-y-3 rounded-2xl bg-white p-4" onSubmit={event => { event.preventDefault(); create.mutate(draft); }}>
      <h2 className="text-lg font-semibold">New repeat order</h2>
      <label className="block text-sm font-medium">Customer name
        <input required maxLength={100} value={draft.customerName} onChange={set("customerName")} className={field} />
      </label>
      <label className="block text-sm font-medium">WhatsApp number
        <input type="tel" maxLength={24} value={draft.phone} onChange={set("phone")} className={field} placeholder="e.g. 0803 123 4567" />
      </label>
      <label className="block text-sm font-medium">Email (optional if you add WhatsApp)
        <input type="email" maxLength={255} value={draft.email} onChange={set("email")} className={field} />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Items</legend>
        {draft.lines.map((line, index) => <div key={index} className="flex gap-2">
          <select aria-label={`Item ${index + 1}`} required value={line.productId} onChange={e => setLine(index, { productId: e.target.value })} className={field}>
            <option value="">{products.isPending ? "Loading products…" : "Choose an item"}</option>
            {products.data?.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
          </select>
          <input aria-label={`Quantity for item ${index + 1}`} type="number" min={1} max={50} required value={line.quantity}
            onChange={e => setLine(index, { quantity: e.target.value })} className="min-h-11 w-20 rounded-xl border border-slate-300 px-3" />
          {draft.lines.length > 1 && <button type="button" aria-label={`Remove item ${index + 1}`} className="min-h-11 px-2 text-red-700"
            onClick={() => setDraft(current => current && { ...current, lines: current.lines.filter((_, i) => i !== index) })}>✕</button>}
        </div>)}
        {draft.lines.length < 20 && <button type="button" className="min-h-11 text-sm font-semibold text-brand-jadeText"
          onClick={() => setDraft(current => current && { ...current, lines: [...current.lines, { productId: "", quantity: "1" }] })}>+ Add item</button>}
      </fieldset>
      <label className="block text-sm font-medium">How often
        <select value={draft.interval} onChange={set("interval")} className={field}>
          {(Object.keys(REPEAT_LABELS) as RepeatInterval[]).map(key => <option key={key} value={key}>{REPEAT_LABELS[key]}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">First order date (Lagos)
        <input type="date" required min={lagosToday()} value={draft.firstRunOn} onChange={set("firstRunOn")} className={field} />
      </label>
      <label className="block text-sm font-medium">Pickup or delivery (optional)
        <select value={draft.fulfilment} onChange={set("fulfilment")} className={field}>
          <option value="">Not set</option>
          <option value="pickup">Pickup</option>
          <option value="delivery">Delivery</option>
        </select>
      </label>
      {draft.fulfilment === "delivery" && <label className="block text-sm font-medium">Delivery address
        <input required minLength={4} maxLength={200} value={draft.address} onChange={set("address")} className={field} />
      </label>}
      {preview.data && <div role="status" className="rounded-xl bg-slate-50 p-3 text-sm">
        <p>Each order today: <strong>{naira(preview.data.amount)}</strong> (prices update to the day of each repeat).</p>
        {preview.data.skipped.length > 0 && <p className="text-red-700">Can&apos;t repeat: {preview.data.skipped.join(", ")}</p>}
        {fee && <p className="mt-1">
          You&apos;ll be charged {naira(fee.naira)} {fee.paid_from === "wallet" ? "from your invoice wallet" : "from the online payment"} for
          each repeat invoice when it&apos;s created. Cancelling an invoice doesn&apos;t refund it. If your wallet is too low,
          the repeat pauses and we let you know.
        </p>}
      </div>}
      {create.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(create.error, "Unable to save the repeat order.")}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={create.isPending || !draftItems(draft).length}
          className="min-h-12 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
          {create.isPending ? "Saving…" : "Save repeat order"}
        </button>
        <button type="button" onClick={() => setDraft(null)} className="min-h-12 rounded-xl px-4">Cancel</button>
      </div>
    </form>}

    {repeats.isPending && <p role="status">Loading repeat orders…</p>}
    {repeats.isError && <p role="alert">Unable to load repeat orders. <button type="button" className="underline" onClick={() => void repeats.refetch()}>Retry</button></p>}
    {repeats.isSuccess && !repeats.data.length && <p>No repeat orders yet.</p>}
    <ul className="space-y-3">
      {repeats.data?.map(repeat => <RepeatRow key={repeat.id} repeat={repeat} />)}
    </ul>
  </main>;
}

function RepeatRow({ repeat }: { repeat: RepeatOrder }) {
  const client = useQueryClient();
  const act = useMutation({
    mutationFn: (action: "pause" | "resume" | "stop") => updateRepeat(repeat.id, action),
    onSuccess: () => void client.invalidateQueries({ queryKey: repeatKeys.all }),
  });
  const latest = repeat.latest_request;
  const button = "min-h-11 rounded-xl border border-slate-300 px-3 text-sm font-semibold disabled:opacity-50";
  return <li className="space-y-1 rounded-2xl bg-white p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-base font-semibold">{repeat.customer_name}</h2>
      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs">{STATUS_LABEL[repeat.status]}</span>
      <span className="text-xs text-slate-600">{repeat.interval_label}{repeat.source === "store" ? " · from your store" : ""}</span>
    </div>
    <p>{repeat.items.join(", ")}</p>
    {repeat.status === "pending" && <p className="font-medium text-amber-800">{repeat.status_note ?? PENDING_NOTE}</p>}
    {(repeat.status === "active" || repeat.status === "paused") && <p>Next order: {lagosDate(repeat.next_run_on)}</p>}
    {latest && <p>
      Last order {latest.run_on ? lagosDate(latest.run_on) : ""}: {naira(latest.amount)}
      {latest.invoice_id && <> · invoice <Link className="underline" href={`/dashboard/invoices/${latest.invoice_id}`}>{latest.invoice_id}</Link> ({latest.invoice_status})</>}
    </p>}
    {repeat.status !== "stopped" && <div className="flex flex-wrap gap-2 pt-1">
      {repeat.status === "active" && <button type="button" disabled={act.isPending} className={button} onClick={() => act.mutate("pause")}>Pause</button>}
      {repeat.status === "paused" && <button type="button" disabled={act.isPending} className={button} onClick={() => act.mutate("resume")}>Resume</button>}
      <button type="button" disabled={act.isPending} className={`${button} text-red-700`}
        onClick={() => { if (window.confirm(`Stop repeat orders for ${repeat.customer_name}?`)) act.mutate("stop"); }}>Stop</button>
    </div>}
    {act.isError && <p role="alert" className="text-red-700">{getApiErrorMessage(act.error, "Couldn't update this repeat.")}</p>}
  </li>;
}
