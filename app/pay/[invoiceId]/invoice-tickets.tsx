"use client";

import { useEffect, useState } from "react";

type InvoiceTicket = { code: string; display_code: string; event_name: string; starts_label: string; seq: number };

/** Ticket links for a paid invoice — shown after payment so instant-checkout buyers always get them. */
export function InvoiceTickets({ apiBaseUrl, invoiceId }: { apiBaseUrl: string; invoiceId: string }) {
  const [tickets, setTickets] = useState<InvoiceTicket[]>([]);
  useEffect(() => {
    let active = true;
    fetch(`${apiBaseUrl}/public/tickets/invoice/${encodeURIComponent(invoiceId)}`, { cache: "no-store" })
      .then(res => res.ok ? res.json() as Promise<{ items: InvoiceTicket[] }> : { items: [] })
      .then(data => { if (active) setTickets(data.items ?? []); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [apiBaseUrl, invoiceId]);
  if (!tickets.length) return null;
  return <section aria-labelledby="your-tickets" className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
    <h3 id="your-tickets" className="font-semibold">Your tickets</h3>
    <p className="text-sm">Open each ticket and show its QR code at the entrance.</p>
    <ul className="space-y-1">
      {tickets.map(ticket => <li key={ticket.code}>
        <a href={`/ticket/${encodeURIComponent(ticket.code)}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          {ticket.event_name} · Ticket #{ticket.seq}
        </a>
        <span className="block text-xs text-slate-600">{ticket.starts_label}</span>
      </li>)}
    </ul>
  </section>;
}
