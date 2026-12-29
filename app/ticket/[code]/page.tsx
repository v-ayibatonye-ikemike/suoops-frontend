import type { Metadata } from "next";

import { getConfig } from "@/lib/config";
import { PoweredByLink } from "@/components/powered-by-link";

type Ticket = {
  code: string;
  display_code: string;
  status: "valid" | "checked_in" | "void";
  checked_in_at: string | null;
  holder_first_name: string;
  seq: number;
  event_name: string;
  starts_at: string;
  ends_at: string | null;
  starts_label: string;
  venue: string | null;
  online_url: string | null;
  organiser: string | null;
  store_slug: string | null;
  qr_png: string | null;
};

type RouteProps = { params: Promise<{ code: string }> };

export const metadata: Metadata = {
  title: "Your ticket",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

async function fetchTicket(code: string): Promise<Ticket | null> {
  const { apiBaseUrl } = getConfig();
  const res = await fetch(`${apiBaseUrl}/public/tickets/${encodeURIComponent(code)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Unable to load this ticket right now.");
  return (await res.json()) as Ticket;
}

const when = (iso: string) => new Date(iso).toLocaleString("en-NG", {
  weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
});

const STATUS = {
  valid: { label: "Valid", tone: "bg-emerald-600 text-white" },
  checked_in: { label: "Checked in", tone: "bg-slate-700 text-white" },
  void: { label: "Not valid", tone: "bg-red-700 text-white" },
} as const;

export default async function TicketPage({ params }: RouteProps) {
  const { code } = await params;
  let ticket: Ticket | null = null;
  let errored = false;
  try {
    ticket = await fetchTicket(code);
  } catch {
    errored = true;
  }
  if (!ticket) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">{errored ? "Couldn’t load your ticket" : "Ticket not found"}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {errored ? "Check your connection and refresh this page." : "Check that you opened the full ticket link."}
        </p>
      </main>
    );
  }
  const status = STATUS[ticket.status];
  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-8 text-slate-900">
      <p className="text-sm text-slate-500">{ticket.organiser ?? "Event"} · Ticket #{ticket.seq}</p>
      <h1 className="mt-1 break-words text-2xl font-bold">{ticket.event_name}</h1>
      <p className="mt-2 text-sm">{ticket.starts_label}</p>
      {ticket.venue && <p className="mt-1 break-words text-sm">{ticket.venue}</p>}
      {ticket.online_url && (
        <a href={ticket.online_url} target="_blank" rel="noopener noreferrer"
          className="mt-2 inline-flex min-h-11 items-center font-semibold underline">Join online event</a>
      )}

      <section aria-label="Ticket" className="mt-6 rounded-2xl border p-5 text-center">
        <p className="text-lg font-semibold">{ticket.holder_first_name}</p>
        <p className={`mx-auto mt-2 inline-block rounded-full px-3 py-1 text-sm font-semibold ${status.tone}`} role="status">
          {status.label}{ticket.status === "checked_in" && ticket.checked_in_at ? ` · ${when(ticket.checked_in_at)}` : ""}
        </p>
        {ticket.qr_png ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={ticket.qr_png} alt="Ticket QR code" className="mx-auto mt-4 h-64 w-64" />
        ) : (
          <p className="mt-4 text-sm text-slate-600">This ticket was refunded or cancelled. Contact the organiser if you think this is a mistake.</p>
        )}
        <p className="mt-3 font-mono text-sm tracking-wider">{ticket.display_code}</p>
        {ticket.status === "valid" && <p className="mt-2 text-xs text-slate-500">Show this QR code at the entrance. Don’t share it — each ticket can be used once.</p>}
      </section>

      {ticket.store_slug && (
        <a className="mt-6 inline-flex min-h-11 items-center underline" href={`/store/${encodeURIComponent(ticket.store_slug)}`}>
          Visit {ticket.organiser ?? "store"}
        </a>
      )}
      <PoweredByLink surface="ticket" className="mt-8" />
    </main>
  );
}
