"use client";

import { useState } from "react";
import { Copy, RefreshCw, Trash2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";

import { addCalendarSource, deleteCalendarSource, resetIcalLink, syncCalendarSource } from "./api";
import type { CalendarSource, StayUnit } from "./types";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos" }) : "Not yet";

/** Export link + imported calendars (Airbnb, Booking.com) for one unit. */
export function UnitCalendarSync({ unit, canManage }: { unit: StayUnit; canManage: boolean }) {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["stays"] });
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");

  const reset = useMutation({
    mutationFn: () => resetIcalLink(unit.product_id),
    onSuccess: () => { setConfirmReset(false); refresh(); },
  });
  const add = useMutation({
    mutationFn: () => addCalendarSource(unit.product_id, { url: url.trim(), label: label.trim() || null }),
    onSuccess: () => { setUrl(""); setLabel(""); refresh(); },
  });

  const copy = async () => {
    if (!unit.ical_export_url) return;
    try {
      await navigator.clipboard.writeText(unit.ical_export_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <article className="space-y-4 rounded-xl border border-brand-border bg-white p-4">
      <h3 className="font-semibold">{unit.name}</h3>

      <div className="space-y-2">
        <p className="text-sm font-medium">1. Your SuoOps calendar link</p>
        <p className="text-xs text-brand-textMuted">Paste this into Airbnb (Import calendar) or Booking.com (Sync calendars). It only shows which nights are busy, never guest details.</p>
        {unit.ical_export_url ? (
          <div className="flex flex-wrap gap-2">
            <input readOnly value={unit.ical_export_url} aria-label={`Calendar link for ${unit.name}`} onFocus={(e) => e.target.select()}
              className="min-h-11 min-w-0 flex-1 rounded-lg border bg-brand-background px-3 text-xs" />
            <button type="button" onClick={() => void copy()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-evergreen px-3 text-sm font-semibold text-white">
              <Copy aria-hidden className="h-4 w-4" /> {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        ) : canManage ? (
          <button type="button" disabled={reset.isPending} onClick={() => reset.mutate()} className="min-h-11 rounded-lg bg-brand-evergreen px-3 text-sm font-semibold text-white disabled:opacity-50">
            {reset.isPending ? "Creating…" : "Create calendar link"}
          </button>
        ) : (
          <p className="text-sm text-brand-textMuted">Ask an admin to create the calendar link.</p>
        )}
        {canManage && unit.ical_export_url && (confirmReset ? (
          <div role="alertdialog" aria-label="Reset calendar link" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <p>The old link stops working at once. You will need to paste the new link into Airbnb or Booking.com again.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" disabled={reset.isPending} onClick={() => reset.mutate()} className="min-h-11 rounded-lg bg-amber-800 px-3 font-semibold text-white disabled:opacity-50">
                {reset.isPending ? "Resetting…" : "Reset link"}
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="min-h-11 px-3 font-semibold">Keep current link</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="min-h-11 text-sm font-semibold text-brand-jadeText underline">Reset link</button>
        ))}
        {reset.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(reset.error, "Could not create the link. Please try again.")}</p>}
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium">2. Calendars from other sites</p>
        <p className="text-xs text-brand-textMuted">Paste the export link from Airbnb, Booking.com or VRBO. Nights booked there are blocked here. Checked every 30 minutes.</p>
        {unit.calendar_sources.length > 0 && (
          <ul className="space-y-2">
            {unit.calendar_sources.map((source) => <SourceRow key={source.id} source={source} canManage={canManage} onChange={refresh} />)}
          </ul>
        )}
        {canManage && unit.calendar_sources.length < 5 && (
          <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (url.trim()) add.mutate(); }}>
            <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
              <input value={url} onChange={(e) => setUrl(e.target.value)} type="url" inputMode="url" placeholder="https://www.airbnb.com/calendar/ical/…"
                aria-label="Calendar link to import" className="min-h-11 min-w-0 rounded-lg border px-3 text-sm" />
              <input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} placeholder="Name, e.g. Airbnb"
                aria-label="Calendar name" className="min-h-11 rounded-lg border px-3 text-sm" />
            </div>
            <button type="submit" disabled={!url.trim() || add.isPending} className="min-h-11 rounded-lg bg-brand-evergreen px-3 text-sm font-semibold text-white disabled:opacity-50">
              {add.isPending ? "Linking…" : "Link calendar"}
            </button>
            {add.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(add.error, "Could not link this calendar.")}</p>}
            {add.data?.last_error && <p role="alert" className="text-sm text-amber-800">Linked, but the first check failed: {add.data.last_error}</p>}
          </form>
        )}
      </div>
    </article>
  );
}

function SourceRow({ source, canManage, onChange }: { source: CalendarSource; canManage: boolean; onChange: () => void }) {
  const sync = useMutation({ mutationFn: () => syncCalendarSource(source.id), onSuccess: onChange });
  const remove = useMutation({ mutationFn: () => deleteCalendarSource(source.id), onSuccess: onChange });
  const [confirmRemove, setConfirmRemove] = useState(false);
  return (
    <li className="rounded-lg border border-brand-border p-3 text-sm">
      <p className="font-semibold">{source.label || "Linked calendar"}</p>
      <p className="truncate text-xs text-brand-textMuted" title={source.url}>{source.url}</p>
      <p className="mt-1 text-xs">
        Last checked: {when(source.last_synced_at)} · {source.event_count} busy period{source.event_count === 1 ? "" : "s"}
      </p>
      {source.last_error && <p className="mt-1 text-xs text-amber-800">Problem: {source.last_error}</p>}
      {canManage && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={sync.isPending} onClick={() => sync.mutate()} className="inline-flex min-h-11 items-center gap-1 rounded-lg border px-3 font-semibold disabled:opacity-50">
            <RefreshCw aria-hidden className={`h-4 w-4 ${sync.isPending ? "animate-spin" : ""}`} /> Check now
          </button>
          {confirmRemove ? (
            <>
              <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className="min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white disabled:opacity-50">
                {remove.isPending ? "Removing…" : "Remove and free its dates"}
              </button>
              <button type="button" onClick={() => setConfirmRemove(false)} className="min-h-11 px-3 font-semibold">Keep</button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmRemove(true)} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 font-semibold text-red-700">
              <Trash2 aria-hidden className="h-4 w-4" /> Remove
            </button>
          )}
        </div>
      )}
      {sync.data && !sync.data.synced && <p role="alert" className="mt-1 text-xs text-amber-800">Could not check it now{sync.data.last_error ? `: ${sync.data.last_error}` : "."}</p>}
      {(sync.isError || remove.isError) && (
        <p role="alert" className="mt-1 text-xs text-red-700">{getApiErrorMessage(sync.error ?? remove.error, "Something went wrong. Please try again.")}</p>
      )}
    </li>
  );
}
