"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { getApiErrorMessage } from "@/api/errors";
import { apiClient } from "@/api/client";
import {
  fromLagosInput, listEvents, removeEvent, saveEvent, ticketKeys, toLagosInput, type TicketEvent,
} from "@/api/tickets";
import type { ProductListResponse } from "@/features/inventory/types";
import { MIN_PLATFORM_FEE } from "@/constants/pricing";

const STATE_LABEL = { on_sale: "On sale", sold_out: "Sold out", started: "Sales closed", ended: "Ended" } as const;

type Draft = { productId: string; startsAt: string; endsAt: string; venue: string; onlineUrl: string; capacity: string };
const EMPTY: Draft = { productId: "", startsAt: "", endsAt: "", venue: "", onlineUrl: "", capacity: "" };

const draftFrom = (event: TicketEvent): Draft => ({
  productId: String(event.product_id),
  startsAt: toLagosInput(event.starts_at),
  endsAt: event.ends_at ? toLagosInput(event.ends_at) : "",
  venue: event.venue ?? "",
  onlineUrl: event.online_url ?? "",
  // Blank keeps current stock, so sales made while editing aren't overwritten.
  capacity: "",
});

export function EventTickets() {
  const client = useQueryClient();
  const { completed } = useNextStep();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState(false);
  const events = useQuery({ queryKey: ticketKeys.events, queryFn: listEvents });
  const products = useQuery({
    queryKey: ["ticket-events", "products"],
    queryFn: async () => (await apiClient.get<ProductListResponse>("/inventory/products?page_size=100")).data.products,
    enabled: draft !== null && !editing,
  });
  const save = useMutation({
    mutationFn: (value: Draft) => saveEvent(Number(value.productId), {
      starts_at: fromLagosInput(value.startsAt) ?? "",
      ends_at: fromLagosInput(value.endsAt),
      venue: value.venue || null,
      online_url: value.onlineUrl || null,
      capacity: value.capacity === "" ? null : Number(value.capacity),
    }),
    onSuccess: (_event, value) => {
      setDraft(null);
      void client.invalidateQueries({ queryKey: ticketKeys.events });
      if (!editing) completed("ticket_event_created", { productId: Number(value.productId) });
    },
  });
  const remove = useMutation({
    mutationFn: removeEvent,
    onSuccess: () => void client.invalidateQueries({ queryKey: ticketKeys.events }),
  });

  const taken = new Set(events.data?.map(event => event.product_id));
  const choices = products.data?.filter(product => !taken.has(product.id)) ?? [];
  const set = (key: keyof Draft) => (event: { target: { value: string } }) =>
    setDraft(current => current && { ...current, [key]: event.target.value });
  const field = "min-h-11 w-full rounded-xl border border-slate-300 px-3";
  const price = draft && (editing
    ? events.data?.find(event => String(event.product_id) === draft.productId)?.price
    : products.data?.find(product => String(product.id) === draft.productId)?.selling_price);
  const free = price !== undefined && price !== null && Number(price) === 0;

  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront">← My Storefront</Link>
    <h1 className="text-2xl font-bold">Event tickets</h1>
    <p className="text-sm">Sell tickets from your store. Buyers get a ticket with a QR code once paid; scan it at the door.</p>
    {!draft && <button type="button" onClick={() => { save.reset(); setEditing(false); setDraft(EMPTY); }}
      className="min-h-12 rounded-xl bg-brand-evergreen px-4 font-semibold text-white">Sell a product as an event ticket</button>}

    {draft && <form className="space-y-3 rounded-2xl bg-white p-4" onSubmit={event => { event.preventDefault(); save.mutate(draft); }}>
      <h2 className="text-lg font-semibold">{editing ? "Edit event" : "New event"}</h2>
      {!editing && <label className="block text-sm font-medium">Ticket product
        <select required value={draft.productId} onChange={set("productId")} className={field}>
          <option value="">{products.isPending ? "Loading products…" : "Choose a product"}</option>
          {choices.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
        </select>
        <span className="block text-xs font-normal text-slate-600">The product name and price become the event name and ticket price. Create the product in Inventory first.</span>
      </label>}
      <label className="block text-sm font-medium">Starts (Lagos time)
        <input type="datetime-local" required value={draft.startsAt} onChange={set("startsAt")} className={field} />
      </label>
      <label className="block text-sm font-medium">Ends (optional)
        <input type="datetime-local" value={draft.endsAt} onChange={set("endsAt")} className={field} />
      </label>
      <label className="block text-sm font-medium">Venue
        <input value={draft.venue} maxLength={200} onChange={set("venue")} className={field} placeholder="e.g. Eko Hotel, Victoria Island" />
      </label>
      <label className="block text-sm font-medium">Online link (for online events)
        <input type="url" pattern="https://.*" value={draft.onlineUrl} maxLength={500} onChange={set("onlineUrl")} className={field} placeholder="https://" />
        <span className="block text-xs font-normal text-slate-600">Only shown to ticket holders.</span>
      </label>
      <label className="block text-sm font-medium">Tickets left to sell
        <input type="number" min={0} max={100000} inputMode="numeric" value={draft.capacity} onChange={set("capacity")} className={field}
          placeholder={editing ? "Leave blank to keep" : "Leave blank to use current stock"} />
      </label>
      {free && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
        Free event: each registration sends the attendee a ₦0 invoice with their tickets, and you&apos;re charged
        ₦{MIN_PLATFORM_FEE} per registration from your wallet. Registrations pause when your wallet can&apos;t cover it.
      </p>}
      {save.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(save.error, "Unable to save the event.")}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={save.isPending} className="min-h-12 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
          {save.isPending ? "Saving…" : "Save event"}
        </button>
        <button type="button" onClick={() => setDraft(null)} className="min-h-12 rounded-xl px-4">Cancel</button>
      </div>
    </form>}

    {events.isPending && <p role="status">Loading events…</p>}
    {events.isError && <p role="alert">Unable to load events. <button type="button" className="underline" onClick={() => void events.refetch()}>Retry</button></p>}
    {events.isSuccess && !events.data.length && <p>No events yet.</p>}
    {remove.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(remove.error, "Unable to remove the event.")}</p>}
    <ul className="space-y-3">
      {events.data?.map(event => <li key={event.product_id} className="space-y-2 rounded-2xl bg-white p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold">{event.name}</h2>
          <span className="text-sm font-semibold">{STATE_LABEL[event.sale_state]}</span>
        </div>
        <p className="text-sm">{event.starts_label}{event.venue ? ` · ${event.venue}` : event.online_url ? " · Online" : ""}</p>
        <p className="text-sm">{event.sold} sold · {event.checked_in} checked in{event.remaining !== null ? ` · ${event.remaining} left` : ""}</p>
        <div className="flex flex-wrap gap-2">
          {/* Full page load: the camera permission is granted by this page's response headers. */}
          <a href={`/dashboard/storefront/tickets/${event.product_id}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-brand-evergreen px-4 font-semibold text-white">Check in & attendees</a>
          <button type="button" className="min-h-11 rounded-xl border border-slate-300 px-4"
            onClick={() => { save.reset(); setEditing(true); setDraft(draftFrom(event)); }}>Edit</button>
          {event.sold === 0 && <button type="button" className="min-h-11 rounded-xl px-4 text-red-700" disabled={remove.isPending}
            onClick={() => { if (window.confirm(`Stop selling ${event.name} as an event ticket?`)) remove.mutate(event.product_id); }}>Remove</button>}
        </div>
      </li>)}
    </ul>
  </main>;
}
