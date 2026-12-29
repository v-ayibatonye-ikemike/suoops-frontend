"use client";

import { useState } from "react";
import { Ban, LockOpen } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { cn } from "@/lib/utils";

import { createStayBlock, deleteStayBlock } from "./api";
import { StateBadge } from "./booking-card";
import { addDays, daysBetween, formatStayDate, formatStayRange, monthGrid } from "./dates";
import type { StayBlock, StayBooking, StayCalendar, StayCalendarUnit } from "./types";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const TAKES_NIGHTS = new Set(["held", "awaiting_confirmation", "secured"]);

const covers = (start: string, end: string, night: string) => night >= start && night < end;

/** Month occupancy for one unit: tap a night to see who is there, or block/unblock it. */
export function UnitOccupancy({ unit, calendar, month, today, canManage }: {
  unit: StayCalendarUnit;
  calendar: StayCalendar;
  month: string;
  today: string;
  canManage: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const full = new Set(unit.full_dates);
  const bookings = calendar.bookings.filter((b) => b.product_id === unit.product_id && TAKES_NIGHTS.has(b.state));
  const blocks = calendar.blocks.filter((b) => b.product_id === unit.product_id);
  const cells = monthGrid(month);

  return (
    <article className="rounded-xl border border-brand-border bg-white p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">{unit.name}</h3>
        {unit.units_available > 1 && <span className="text-xs text-brand-textMuted">{unit.units_available} rooms</span>}
      </div>
      <div role="grid" aria-label={`${unit.name} occupancy`} className="grid grid-cols-7 gap-1 text-center text-xs">
        {WEEKDAYS.map((d) => <span key={d} role="columnheader" className="py-1 font-medium text-brand-textMuted">{d}</span>)}
        {cells.map((iso, i) => {
          if (!iso) return <span key={`b-${i}`} aria-hidden />;
          const booked = unit.booked_units_by_date[iso] ?? 0;
          const blocked = blocks.some((b) => covers(b.start_date, b.end_date, iso));
          const isFull = full.has(iso);
          const past = iso < today;
          const status = isFull ? (blocked && !bookings.some((b) => covers(b.check_in, b.check_out, iso)) ? "blocked" : "full")
            : booked > 0 ? "partial" : "free";
          const label = status === "full" ? "booked" : status === "blocked" ? "blocked" : status === "partial" ? `${booked} of ${unit.units_available} taken` : "free";
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              aria-selected={selected === iso}
              aria-label={`${formatStayDate(iso)}, ${label}`}
              onClick={() => setSelected(iso === selected ? null : iso)}
              className={cn(
                "flex h-11 flex-col items-center justify-center rounded-md border text-sm",
                status === "full" && "border-brand-evergreen bg-brand-evergreen text-white",
                status === "blocked" && "border-slate-400 bg-slate-200 text-slate-700 line-through",
                status === "partial" && "border-amber-300 bg-amber-100 text-amber-900",
                status === "free" && "border-brand-border bg-white",
                past && "opacity-50",
                selected === iso && "ring-2 ring-brand-jade ring-offset-1",
                iso === today && "font-bold underline",
              )}
            >
              {Number(iso.slice(8))}
              {status === "partial" && <span className="text-[10px] leading-none">{booked}/{unit.units_available}</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-brand-textMuted">
        <span><span aria-hidden className="mr-1 inline-block h-3 w-3 rounded bg-brand-evergreen align-middle" />Booked</span>
        {unit.units_available > 1 && <span><span aria-hidden className="mr-1 inline-block h-3 w-3 rounded bg-amber-100 align-middle" />Some rooms taken</span>}
        <span><span aria-hidden className="mr-1 inline-block h-3 w-3 rounded bg-slate-200 align-middle" />Blocked</span>
      </p>
      {selected && (
        <NightDetail
          key={selected}
          unit={unit}
          night={selected}
          bookings={bookings.filter((b) => covers(b.check_in, b.check_out, selected))}
          blocks={blocks.filter((b) => covers(b.start_date, b.end_date, selected))}
          canManage={canManage}
          canBlock={selected >= today}
        />
      )}
    </article>
  );
}

function NightDetail({ unit, night, bookings, blocks, canManage, canBlock }: {
  unit: StayCalendarUnit;
  night: string;
  bookings: StayBooking[];
  blocks: StayBlock[];
  canManage: boolean;
  canBlock: boolean;
}) {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["stays"] });
  const [endDate, setEndDate] = useState(addDays(night, 1));
  const [note, setNote] = useState("");
  const [rooms, setRooms] = useState<number | "">("");
  const block = useMutation({
    mutationFn: () => createStayBlock(unit.product_id, { start_date: night, end_date: endDate, note: note.trim() || null, units: rooms === "" ? null : rooms }),
    onSuccess: refresh,
  });
  const unblock = useMutation({ mutationFn: (id: number) => deleteStayBlock(id), onSuccess: refresh });

  return (
    <section aria-label={`Night of ${formatStayDate(night)}`} className="mt-3 space-y-3 rounded-lg bg-brand-background p-3 text-sm">
      <p className="font-semibold">Night of {formatStayDate(night)}</p>
      {bookings.length === 0 && blocks.length === 0 && <p className="text-brand-textMuted">Free.</p>}
      {bookings.length > 0 && (
        <ul className="space-y-1">
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{b.guest_name || "Guest"}</span>
              <span className="text-brand-textMuted">{formatStayRange(b.check_in, b.check_out)}{b.units > 1 ? ` · ${b.units} rooms` : ""}</span>
              <StateBadge state={b.state} />
            </li>
          ))}
        </ul>
      )}
      {blocks.length > 0 && (
        <ul className="space-y-2">
          {blocks.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <Ban aria-hidden className="mr-1 inline h-4 w-4" />
                {b.kind === "external" ? `Booked on ${b.source_label || "another site"}` : "Blocked"}
                {b.note ? ` · ${b.note}` : ""} · {formatStayRange(b.start_date, b.end_date)}
                {b.units ? ` · ${b.units} room${b.units === 1 ? "" : "s"}` : ""}
              </span>
              {canManage && b.kind === "blocked" && (
                <button type="button" disabled={unblock.isPending} onClick={() => unblock.mutate(b.id)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg border bg-white px-3 font-semibold disabled:opacity-50">
                  <LockOpen aria-hidden className="h-4 w-4" /> Unblock
                </button>
              )}
              {b.kind === "external" && <span className="text-xs text-brand-textMuted">Free it on that site, or remove the link below.</span>}
            </li>
          ))}
        </ul>
      )}
      {unblock.isError && <p role="alert" className="text-red-700">{getApiErrorMessage(unblock.error, "Could not unblock. Please try again.")}</p>}
      {canManage && canBlock && (
        <form className="space-y-2 border-t border-brand-border pt-3" onSubmit={(e) => { e.preventDefault(); block.mutate(); }}>
          <p className="font-medium">Block nights (not taking guests)</p>
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-xs">Free again on</span>
              <input type="date" value={endDate} min={addDays(night, 1)} onChange={(e) => setEndDate(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-2" />
            </label>
            {unit.units_available > 1 && (
              <label className="block">
                <span className="text-xs">Rooms</span>
                <select value={rooms} onChange={(e) => setRooms(e.target.value ? Number(e.target.value) : "")} className="mt-1 min-h-11 w-full rounded-lg border px-2">
                  <option value="">All rooms</option>
                  {Array.from({ length: unit.units_available }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            )}
          </div>
          <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Reason (optional), e.g. Repairs" aria-label="Reason"
            className="min-h-11 w-full rounded-lg border px-3" />
          <button type="submit" disabled={block.isPending || daysBetween(night, endDate) < 1}
            className="min-h-11 rounded-lg bg-brand-evergreen px-3 font-semibold text-white disabled:opacity-50">
            {block.isPending ? "Blocking…" : `Block ${Math.max(1, daysBetween(night, endDate))} night${daysBetween(night, endDate) === 1 ? "" : "s"}`}
          </button>
          {block.isError && <p role="alert" className="text-red-700">{getApiErrorMessage(block.error, "Could not block these nights.")}</p>}
          {block.isSuccess && <p role="status" className="text-emerald-800">Blocked. Existing bookings are not affected.</p>}
        </form>
      )}
    </section>
  );
}
