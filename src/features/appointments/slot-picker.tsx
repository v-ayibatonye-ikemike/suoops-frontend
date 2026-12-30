"use client";

import { useEffect, useState } from "react";

const lagosToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });

const addDays = (date: string, days: number) => {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
};

export const slotLabel = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

/** Pick a date, then one of the free times the server returns for it (Lagos time). */
export function SlotPicker({ loadSlots, onPick, busy, pickLabel = "Move to this time" }: {
  loadSlots: (date: string) => Promise<string[]>;
  onPick: (date: string, time: string) => void;
  busy?: boolean;
  pickLabel?: string;
}) {
  const today = lagosToday();
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [time, setTime] = useState("");

  useEffect(() => {
    let live = true;
    setSlots(null);
    setTime("");
    setError("");
    loadSlots(date)
      .then(found => { if (live) setSlots(found); })
      .catch((err: unknown) => { if (live) setError(err instanceof Error ? err.message : "Could not load times."); });
    return () => { live = false; };
  }, [date, loadSlots]);

  return <div className="space-y-3">
    <label className="block text-sm font-medium">
      Date
      <input type="date" value={date} min={today} max={addDays(today, 60)}
        onChange={event => event.target.value && setDate(event.target.value)}
        className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3" />
    </label>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {!error && slots === null && <p role="status" className="text-sm text-slate-600">Loading free times…</p>}
    {slots?.length === 0 && <p className="text-sm text-slate-600">No free times that day. Try another date.</p>}
    {!!slots?.length && <fieldset>
      <legend className="text-sm font-medium">Free times (Lagos time)</legend>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {slots.map(slot => <button key={slot} type="button" aria-pressed={time === slot} onClick={() => setTime(slot)}
          className={`min-h-11 rounded-lg border text-sm font-medium ${time === slot ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300"}`}>
          {slotLabel(slot)}
        </button>)}
      </div>
    </fieldset>}
    <button type="button" disabled={!time || busy} onClick={() => onPick(date, time)}
      className="min-h-11 w-full rounded-lg bg-slate-900 px-4 font-semibold text-white disabled:opacity-50">
      {busy ? "Saving…" : pickLabel}
    </button>
  </div>;
}
