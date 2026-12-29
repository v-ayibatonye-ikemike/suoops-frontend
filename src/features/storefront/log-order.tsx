"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/api/errors";
import {
  draftOrderFromChat, getRecentRiders, logOrder, requestKey, type LogOrderInput, type OrderDraft, type StorefrontRequest,
} from "@/api/storefront-requests";
import { Drawer } from "@/components/ui/drawer";
import { BankDetailsRequiredGate } from "@/features/dashboard/bank-details-required-gate";
import { InvoiceCreateForm } from "@/features/invoices/invoice-create-form";
import { InvoiceLineItems, type LineDraft } from "@/features/invoices/invoice-line-items";
import { ridersKey } from "./rider-link";

type Kind = "order" | "job";
type Method = "pickup" | "delivery" | "";

let nextId = 0;
const line = (patch: Partial<LineDraft> = {}): LineDraft => ({
  id: `log-line-${++nextId}`, description: "", quantity: 1, unit_price: 0, product_id: null, ...patch,
});
const input = "mt-1 min-h-11 w-full rounded-lg border border-brand-border bg-white px-3 text-brand-text";

/** FastAPI validation errors arrive as a list; show the first readable message. */
function errorText(error: unknown) {
  const detail = isAxiosError(error) ? (error.response?.data as { detail?: unknown } | undefined)?.detail : undefined;
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string") return String(detail[0].msg).replace(/^Value error, /, "");
  return getApiErrorMessage(error, "Could not save this order. Check the details and try again.");
}

/** "Log an order": record a sale agreed in a DM or on a call, then go straight to its invoice. */
export function LogOrder() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<StorefrontRequest | null>(null);
  const [formKey, setFormKey] = useState(0);
  const close = () => { setOpen(false); setSaved(null); setFormKey(key => key + 1); };
  return <section aria-label="Log an order" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4 text-sm">
    <div>
      <h2 className="text-lg font-bold">Got an order on WhatsApp, Instagram or a call?</h2>
      <p className="text-slate-600">Log it here to send an invoice, track it and hand it to a rider.</p>
    </div>
    <button type="button" onClick={() => setOpen(true)}
      className="min-h-12 rounded-xl bg-brand-evergreen px-5 font-semibold text-white">Log an order</button>
    {open && <Drawer open onClose={close} title={saved ? "Create invoice" : "Log an order"}
      description={saved ? "Order saved. Send the invoice so the customer can pay." : undefined}>
      {saved ? <div className="space-y-3">
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          Order saved for {saved.customer_name}. It&apos;s also under Pending invoice requests if you want to invoice later.
        </p>
        {saved.tracking_url && <p className="break-all text-sm">Tracking link: {saved.tracking_url}</p>}
        <BankDetailsRequiredGate><InvoiceCreateForm embedded storefrontRequest={saved} /></BankDetailsRequiredGate>
      </div> : <LogOrderForm key={formKey} onSaved={setSaved} />}
    </Drawer>}
  </section>;
}

export function LogOrderForm({ onSaved }: { onSaved: (request: StorefrontRequest) => void }) {
  const client = useQueryClient();
  const [chat, setChat] = useState("");
  const [kind, setKind] = useState<Kind>("order");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [lines, setLines] = useState<LineDraft[]>(() => [line()]);
  const [pkg, setPkg] = useState("");
  const [price, setPrice] = useState("");
  const [when, setWhen] = useState("");
  const [duration, setDuration] = useState("");
  const [method, setMethod] = useState<Method>("");
  const [address, setAddress] = useState("");
  const [pickup, setPickup] = useState("");
  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [drafted, setDrafted] = useState<{ notice: string | null; warnings: string[] } | null>(null);
  const riders = useQuery({ queryKey: ridersKey, queryFn: getRecentRiders, enabled: kind === "job", retry: false });

  const applyDraft = (draft: OrderDraft) => {
    const job = Boolean(draft.pickup_address && draft.delivery_address);
    setKind(job ? "job" : "order");
    if (draft.customer_name) setName(draft.customer_name);
    if (draft.customer_phone) setPhone(draft.customer_phone);
    if (draft.customer_email) setEmail(draft.customer_email);
    if (draft.needed_by_local) setWhen(draft.needed_by_local);
    if (draft.notes) setNotes(draft.notes);
    if (job) {
      setPickup(draft.pickup_address ?? "");
      setAddress(draft.delivery_address ?? "");
      const first = draft.items[0];
      if (first) {
        setPkg(first.description.replace(/^Delivery:\s*/i, ""));
        if (first.unit_price) setPrice(String(Number(first.unit_price)));
      }
      return;
    }
    if (draft.fulfilment_method) setMethod(draft.fulfilment_method);
    if (draft.delivery_address) setAddress(draft.delivery_address);
    if (draft.items.length) {
      setLines(draft.items.map(item => line({
        description: item.description, quantity: item.quantity, product_id: item.product_id,
        unit_price: item.unit_price ? Number(item.unit_price) : 0,
      })));
    }
  };

  const reader = useMutation({
    mutationFn: draftOrderFromChat,
    onSuccess: data => {
      applyDraft(data.draft);
      setDrafted({ notice: data.notice, warnings: data.warnings });
    },
  });

  const save = useMutation({
    mutationFn: logOrder,
    onSuccess: data => {
      void client.invalidateQueries({ queryKey: requestKey });
      void client.invalidateQueries({ queryKey: ridersKey });
      onSaved(data);
    },
    onError: error => setProblem(errorText(error)),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setProblem(null);
    const items = kind === "job"
      ? [{ description: pkg.trim() ? `Delivery: ${pkg.trim()}` : "Delivery", quantity: 1, unit_price: price.trim() }]
      : lines.filter(l => l.product_id || l.description.trim())
        .map(l => ({ product_id: l.product_id ?? null, description: l.description.trim() || null, quantity: l.quantity, unit_price: String(l.unit_price) }));
    if (!name.trim()) return setProblem("Enter the customer's name.");
    if (!phone.trim() && !email.trim()) return setProblem("Enter the customer's phone number or email so they get the invoice.");
    if (!items.length) return setProblem("Add at least one item.");
    if (items.some(item => !(Number(item.unit_price) > 0))) return setProblem("Add the agreed price for each item.");
    const delivery = kind === "job" || method === "delivery";
    if (delivery && !address.trim()) return setProblem("Enter the drop-off address.");
    if (kind === "job" && !pickup.trim()) return setProblem("Enter the pick-up address.");
    const body: LogOrderInput = {
      customer_name: name.trim(), customer_phone: phone.trim() || null, customer_email: email.trim() || null, items,
      fulfilment_method: delivery ? "delivery" : method || null,
      delivery_address: delivery ? address.trim() : null,
      pickup_address: kind === "job" ? pickup.trim() : null,
      // The seller enters Lagos time (UTC+1 all year).
      needed_by: when ? `${when}:00+01:00` : null,
      duration_minutes: when && duration ? Number(duration) : null,
      notes: notes.trim() || null,
      rider_name: kind === "job" ? riderName.trim() || null : null,
      rider_phone: kind === "job" ? riderPhone.trim() || null : null,
    };
    save.mutate(body);
  };

  return <form className="space-y-5 text-sm text-brand-text" onSubmit={submit} aria-busy={save.isPending}>
    <section className="space-y-2 rounded-xl border border-brand-border bg-brand-background p-3">
      <label htmlFor="log-chat" className="block font-semibold">Paste the chat (optional)</label>
      <p className="text-brand-textMuted">Paste the WhatsApp or Instagram messages, or type what was agreed on the call. We&apos;ll fill the form for you to check.</p>
      <textarea id="log-chat" rows={4} value={chat} maxLength={6000} onChange={e => setChat(e.target.value)}
        placeholder="e.g. Ada: I want 2 trays of jollof for Saturday 2pm, deliver to 5 Admiralty Way, Lekki. 08031234567"
        className="w-full rounded-lg border border-brand-border bg-white p-3" />
      <button type="button" disabled={chat.trim().length < 3 || reader.isPending} onClick={() => reader.mutate(chat.trim())}
        className="min-h-11 rounded-xl border border-brand-evergreen px-4 font-semibold text-brand-evergreen disabled:opacity-50">
        {reader.isPending ? "Reading…" : "Fill the form from this chat"}
      </button>
      {reader.isError && <p role="alert">{getApiErrorMessage(reader.error, "Couldn't read that chat. Fill the form yourself.")}</p>}
      {drafted && <div role="status" className="space-y-1 rounded-lg bg-amber-50 p-3 text-amber-900">
        <p className="font-semibold">Draft filled from the chat. Check every field — nothing is saved until you tap Save order &amp; create invoice.</p>
        {drafted.notice && <p>{drafted.notice}</p>}
        {drafted.warnings.map(warning => <p key={warning}>{warning}</p>)}
      </div>}
    </section>

    <fieldset className="space-y-2">
      <legend className="font-semibold">What is it?</legend>
      <div className="flex flex-wrap gap-4">
        <label className="flex min-h-11 items-center gap-2"><input type="radio" name="log-kind" checked={kind === "order"} onChange={() => setKind("order")} />Customer order</label>
        <label className="flex min-h-11 items-center gap-2"><input type="radio" name="log-kind" checked={kind === "job"} onChange={() => setKind("job")} />Delivery job (pick up &amp; drop off)</label>
      </div>
    </fieldset>

    <section className="space-y-2">
      <h3 className="font-semibold">Customer</h3>
      <label className="block">Customer name<input className={input} value={name} maxLength={100} onChange={e => setName(e.target.value)} /></label>
      <label className="block">Customer phone (WhatsApp)<input className={input} value={phone} inputMode="tel" maxLength={24} onChange={e => setPhone(e.target.value)} /></label>
      <label className="block">Customer email (optional)<input className={input} type="email" value={email} maxLength={255} onChange={e => setEmail(e.target.value)} /></label>
      <p className="text-xs text-brand-textMuted">We send the invoice and tracking link here. Add a phone number or an email.</p>
    </section>

    {kind === "order" ? <InvoiceLineItems lines={lines} showProductPicker currency="NGN" heading="Items"
      onUpdateLine={(id, patch) => setLines(current => current.map(l => l.id === id ? { ...l, ...patch } : l))}
      onRemoveLine={id => setLines(current => current.length > 1 ? current.filter(l => l.id !== id) : current)}
      onAddLine={() => setLines(current => [...current, line()])} />
    : <section className="space-y-2">
      <h3 className="font-semibold">Delivery job</h3>
      <label className="block">Pick-up address<input className={input} value={pickup} maxLength={200} onChange={e => setPickup(e.target.value)} /></label>
      <label className="block">Drop-off address<input className={input} value={address} maxLength={200} onChange={e => setAddress(e.target.value)} /></label>
      <label className="block">Package<input className={input} value={pkg} maxLength={180} placeholder="e.g. 1 carton of drinks" onChange={e => setPkg(e.target.value)} /></label>
      <label className="block">Delivery price (₦)<input className={input} value={price} inputMode="decimal" onChange={e => setPrice(e.target.value)} /></label>
      <h4 className="pt-2 font-semibold">Rider (optional)</h4>
      {riders.data && riders.data.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Recent riders">
        {riders.data.map(r => <button key={`${r.name}-${r.phone}`} type="button" className="min-h-11 rounded-full border border-brand-border px-3"
          onClick={() => { setRiderName(r.name); setRiderPhone(r.phone ?? ""); }}>{r.name}</button>)}
      </div>}
      <label className="block">Rider name<input className={input} value={riderName} maxLength={100} onChange={e => setRiderName(e.target.value)} /></label>
      <label className="block">Rider WhatsApp number<input className={input} value={riderPhone} inputMode="tel" maxLength={24} onChange={e => setRiderPhone(e.target.value)} /></label>
    </section>}

    <section className="space-y-2">
      <h3 className="font-semibold">When</h3>
      <label className="block">Date and time needed (optional)
        <input className={input} type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} />
      </label>
      {when && kind === "order" && <label className="block">Booking length in minutes (only for appointments)
        <input className={input} inputMode="numeric" value={duration} onChange={e => setDuration(e.target.value.replace(/\D/g, ""))} />
      </label>}
    </section>

    {kind === "order" && <fieldset className="space-y-2">
      <legend className="font-semibold">Pickup or delivery</legend>
      <div className="flex flex-wrap gap-4">
        {([["", "Not needed"], ["pickup", "Customer picks up"], ["delivery", "We deliver"]] as const).map(([value, label]) =>
          <label key={value || "none"} className="flex min-h-11 items-center gap-2">
            <input type="radio" name="log-method" checked={method === value} onChange={() => setMethod(value)} />{label}
          </label>)}
      </div>
      {method === "delivery" && <label className="block">Delivery address
        <input className={input} value={address} maxLength={200} onChange={e => setAddress(e.target.value)} /></label>}
    </fieldset>}

    <label className="block font-semibold">Notes for you (optional)
      <textarea className="mt-1 w-full rounded-lg border border-brand-border p-3 font-normal" rows={2} maxLength={500}
        value={notes} onChange={e => setNotes(e.target.value)} />
    </label>
    <p className="text-xs text-brand-textMuted">Notes stay private to your business.</p>

    {problem && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-900">{problem}</p>}
    <button type="submit" disabled={save.isPending}
      className="min-h-12 w-full rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
      {save.isPending ? "Saving…" : "Save order & create invoice"}
    </button>
  </form>;
}
