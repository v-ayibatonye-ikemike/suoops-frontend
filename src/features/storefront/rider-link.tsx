"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  activeOrdersKey, createRiderLink, getRecentRiders, revokeRiderLink, type ActiveOrder, type RiderLink,
} from "@/api/storefront-requests";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { RiderMap } from "./rider-map";

export const ridersKey = ["storefront-riders"] as const;

/** Lets the seller hand a delivery to a rider with a private link, and see the rider's last shared location. */
export function RiderLinkPanel({ order }: { order: ActiveOrder }) {
  const client = useQueryClient();
  const { completed } = useNextStep();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(order.rider_name ?? "");
  const [phone, setPhone] = useState(order.rider_phone ?? "");
  const [link, setLink] = useState<RiderLink | null>(null);
  const [copied, setCopied] = useState(false);
  const riders = useQuery({ queryKey: ridersKey, queryFn: getRecentRiders, enabled: editing, retry: false });
  const refresh = () => client.invalidateQueries({ queryKey: activeOrdersKey });
  const create = useMutation({
    mutationFn: (regenerate: boolean) => createRiderLink(order.id, {
      rider_name: name.trim() || null, rider_phone: phone.trim() || null, regenerate,
    }),
    onSuccess: data => {
      setLink(data);
      setEditing(false);
      setCopied(false);
      void client.invalidateQueries({ queryKey: ridersKey });
      void refresh();
      completed("rider_link_created", { invoiceId: order.invoice_id });
    },
  });
  const revoke = useMutation({
    mutationFn: () => revokeRiderLink(order.id),
    onSuccess: () => { setLink(null); void refresh(); },
  });
  const hasLink = Boolean(link?.rider_url || order.rider_url);
  const rider = link?.rider_name ?? order.rider_name;
  const copy = async () => {
    const url = link?.rider_url ?? order.rider_url;
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return <div className="space-y-2 rounded-xl bg-slate-50 p-3">
    <p className="font-semibold">{rider ? `Rider: ${rider}` : "Rider"}{order.rider_phone && !editing ? ` · ${order.rider_phone}` : ""}</p>
    {order.rider_location && <RiderMap location={order.rider_location} />}
    {(create.isError || revoke.isError) && <p role="alert">Could not update the rider link. Try again.</p>}
    {editing ? <div className="space-y-2">
      {riders.data && riders.data.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Recent riders">
        {riders.data.map(r => <button key={`${r.name}-${r.phone}`} type="button"
          className="min-h-11 rounded-full border border-slate-300 bg-white px-3"
          onClick={() => { setName(r.name); setPhone(r.phone ?? ""); }}>{r.name}</button>)}
      </div>}
      <label className="block">Rider name
        <input value={name} onChange={e => setName(e.target.value)} maxLength={100}
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" />
      </label>
      <label className="block">Rider WhatsApp number
        <input value={phone} onChange={e => setPhone(e.target.value)} inputMode="tel" maxLength={24}
          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3" />
      </label>
      <button type="button" disabled={create.isPending} onClick={() => create.mutate(false)}
        className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
        {hasLink ? "Save rider" : "Create rider link"}
      </button>
    </div> : <div className="flex flex-wrap items-center gap-3">
      {link ? <a href={link.share_url} target="_blank" rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center rounded-xl bg-brand-evergreen px-4 font-semibold text-white">
        Send to {link.rider_name ? link.rider_name.split(" ")[0] : "rider"} on WhatsApp
      </a> : <button type="button" disabled={create.isPending} onClick={() => hasLink ? create.mutate(false) : setEditing(true)}
        className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
        {hasLink ? "Share rider link" : "Create rider link"}
      </button>}
      {hasLink && <>
        <button type="button" className="min-h-11 underline" onClick={() => void copy()}>{copied ? "Rider link copied" : "Copy rider link"}</button>
        <button type="button" className="min-h-11 underline" onClick={() => setEditing(true)}>Change rider</button>
        <button type="button" className="min-h-11 underline" disabled={create.isPending} onClick={() => {
          if (window.confirm("Make a new rider link? The old link will stop working.")) create.mutate(true);
        }}>New link</button>
        <button type="button" className="min-h-11 underline" disabled={revoke.isPending} onClick={() => {
          if (window.confirm("Turn off the rider link?")) revoke.mutate();
        }}>Turn off link</button>
      </>}
    </div>}
    <p className="text-xs text-slate-600">
      The rider opens the link to see the drop-off, call the customer, mark the order on its way and delivered,
      and share their location while the page is open.
    </p>
  </div>;
}
