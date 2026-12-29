"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "@/api/errors";
import { checkIn, downloadAttendeesCsv, getAttendees, ticketKeys, undoCheckIn, type CheckInResult } from "@/api/tickets";
import { TicketScanner } from "./ticket-scanner";

const lagosTime = (iso?: string | null) => iso
  ? new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
  : "";

const TONE = {
  valid: "border-emerald-600 bg-emerald-50 text-emerald-900",
  already_used: "border-amber-500 bg-amber-50 text-amber-900",
  wrong_event: "border-red-600 bg-red-50 text-red-900",
  void: "border-red-600 bg-red-50 text-red-900",
  not_found: "border-red-600 bg-red-50 text-red-900",
} as const;

export function CheckInResultCard({ result }: { result: CheckInResult }) {
  let title: string;
  let detail = "";
  if (result.result === "not_found") {
    title = "Ticket not found";
    detail = "Check the code, or ask the buyer to open their ticket link.";
  } else {
    const who = `${result.holder_name} · ticket #${result.seq} · ${result.code}`;
    if (result.result === "valid") {
      title = "Valid — checked in";
      detail = who;
    } else if (result.result === "already_used") {
      title = "Already used";
      detail = `${who} · checked in ${lagosTime(result.checked_in_at)}`;
    } else if (result.result === "wrong_event") {
      title = "Wrong event";
      detail = `This ticket is for ${result.event_name ?? "another event"}. ${who}`;
    } else {
      title = "Not valid";
      detail = `The order for this ticket was refunded, cancelled, or is unpaid. ${who}`;
    }
  }
  return <div role="status" aria-live="assertive" className={`rounded-2xl border-2 p-4 ${TONE[result.result]}`}>
    <p className="text-xl font-bold">{title}</p>
    {detail && <p className="mt-1 break-all text-sm">{detail}</p>}
  </div>;
}

export function EventCheckIn({ productId }: { productId: number }) {
  const client = useQueryClient();
  const [last, setLast] = useState<CheckInResult | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [undoMessage, setUndoMessage] = useState<string | null>(null);
  const attendees = useQuery({ queryKey: ticketKeys.attendees(productId), queryFn: () => getAttendees(productId) });
  const scan = useMutation({
    mutationFn: (code: string) => checkIn(productId, code),
    onSuccess: result => {
      setLast(result);
      if (result.result === "valid") void client.invalidateQueries({ queryKey: ticketKeys.attendees(productId) });
    },
  });
  // A wrong tap at the door must be reversible, or the real holder is turned away.
  const undo = useMutation({
    mutationFn: (code: string) => undoCheckIn(productId, code),
    onSuccess: result => {
      setLast(null);
      setUndoMessage(result.result === "undone"
        ? `Check-in undone${result.holder_name ? ` for ${result.holder_name}` : ""}. The ticket can be scanned again.`
        : "This ticket wasn’t checked in.");
      void client.invalidateQueries({ queryKey: ticketKeys.attendees(productId) });
    },
  });

  async function download() {
    setCsvError(null);
    try {
      const blob = await downloadAttendeesCsv(productId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `attendees-${productId}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setCsvError(getApiErrorMessage(error, "Unable to download the attendee list."));
    }
  }

  const event = attendees.data?.event;
  const items = attendees.data?.items ?? [];
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/storefront/tickets">← Event tickets</Link>
    <h1 className="text-2xl font-bold">{event?.name ?? "Check-in"}</h1>
    {event && <p className="text-sm">{event.starts_label}{event.venue ? ` · ${event.venue}` : event.online_url ? " · Online" : ""}</p>}
    <TicketScanner busy={scan.isPending} onCode={code => { setUndoMessage(null); scan.mutate(code); }} />
    {scan.isPending && <p role="status">Checking ticket…</p>}
    {scan.isError && <p role="alert" className="text-red-700">{getApiErrorMessage(scan.error, "Unable to check this ticket. Try again.")}</p>}
    {last && !scan.isPending && <CheckInResultCard result={last} />}
    {last?.result === "valid" && !scan.isPending && <button type="button" disabled={undo.isPending}
      onClick={() => undo.mutate(last.code)}
      className="min-h-11 rounded-xl border border-slate-400 px-3 font-semibold text-slate-700 disabled:opacity-50">
      Undo this check-in
    </button>}
    {undoMessage && <p role="status" className="text-sm">{undoMessage}</p>}
    {undo.isError && <p role="alert" className="text-red-700">{getApiErrorMessage(undo.error, "Unable to undo this check-in. Try again.")}</p>}

    <section className="space-y-3 rounded-2xl bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Attendees</h2>
        <button type="button" onClick={() => void download()} disabled={!items.length}
          className="min-h-11 rounded-xl border border-brand-evergreen px-3 font-semibold text-brand-evergreen disabled:opacity-50">
          Download CSV
        </button>
      </div>
      {event && <p className="text-sm" aria-label="Attendance counts">
        <strong>{event.sold}</strong> sold · <strong>{event.checked_in}</strong> checked in
        {event.remaining !== null && <> · <strong>{event.remaining}</strong> left</>}
      </p>}
      {csvError && <p role="alert" className="text-sm text-red-700">{csvError}</p>}
      {attendees.isPending && <p role="status">Loading attendees…</p>}
      {attendees.isError && <p role="alert">Unable to load attendees. <button type="button" className="underline" onClick={() => void attendees.refetch()}>Retry</button></p>}
      {attendees.isSuccess && !items.length && <p>No tickets sold yet.</p>}
      <ul className="divide-y">
        {items.map(item => <li key={item.code} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
          <span><span className="font-semibold">{item.holder_name}</span> #{item.seq} <span className="font-mono text-xs text-slate-500">{item.code}</span></span>
          <span className="flex items-center gap-2">
            {item.status === "checked_in" ? `Checked in ${lagosTime(item.checked_in_at)}` : item.status === "void" ? "Not valid" : "Not yet"}
            {item.status === "checked_in" && <button type="button" disabled={undo.isPending}
              aria-label={`Undo check-in for ${item.holder_name} ticket #${item.seq}`}
              onClick={() => undo.mutate(item.code)} className="min-h-11 px-2 text-brand-jadeText underline disabled:opacity-50">
              Undo
            </button>}
          </span>
        </li>)}
      </ul>
    </section>
  </main>;
}
