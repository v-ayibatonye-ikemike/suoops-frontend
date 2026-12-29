"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";

import {
  MAX_AHEAD_DAYS,
  addDays,
  formatStayDate,
  isCheckInDisabled,
  isValidCheckOut,
  monthGrid,
  monthLabel,
  monthStart,
} from "./dates";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

interface Props {
  today: string;
  unavailable: ReadonlySet<string>;
  checkIn: string | null;
  checkOut: string | null;
  onChange: (range: { checkIn: string | null; checkOut: string | null }) => void;
}

/**
 * Check-in / check-out picker. Taken nights are greyed out and can't be a
 * check-in, but a guest can still check out on the morning of a taken night.
 */
export function DateRangeCalendar({ today, unavailable, checkIn, checkOut, onChange }: Props) {
  const firstMonth = monthStart(today);
  const lastMonth = monthStart(addDays(today, MAX_AHEAD_DAYS - 1));
  const [month, setMonth] = useState(() => monthStart(checkIn ?? today));
  const cells = useMemo(() => monthGrid(month), [month]);
  const pickingCheckOut = Boolean(checkIn && !checkOut);

  const select = (iso: string) => {
    if (pickingCheckOut && checkIn && isValidCheckOut(checkIn, iso, unavailable)) {
      onChange({ checkIn, checkOut: iso });
      return;
    }
    if (!isCheckInDisabled(iso, unavailable, today)) onChange({ checkIn: iso, checkOut: null });
  };

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <p aria-live="polite" className="mb-2 text-sm font-medium text-slate-700">
        {!checkIn ? "Tap your check-in date" : pickingCheckOut ? "Now tap your check-out date" : `${formatStayDate(checkIn)} → ${formatStayDate(checkOut as string)}`}
      </p>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous month"
          disabled={month <= firstMonth}
          onClick={() => setMonth(monthStart(month, -1))}
          className="grid h-11 w-11 place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-30"
        >
          <ChevronLeft aria-hidden className="h-5 w-5" />
        </button>
        <p className="font-semibold">{monthLabel(month)}</p>
        <button
          type="button"
          aria-label="Next month"
          disabled={month >= lastMonth}
          onClick={() => setMonth(monthStart(month, 1))}
          className="grid h-11 w-11 place-items-center rounded-lg hover:bg-slate-100 disabled:opacity-30"
        >
          <ChevronRight aria-hidden className="h-5 w-5" />
        </button>
      </div>
      <div role="grid" aria-label={monthLabel(month)} className="grid grid-cols-7 gap-1 text-center text-sm">
        {WEEKDAYS.map((d) => (
          <span key={d} role="columnheader" className="py-1 text-xs font-medium text-slate-500">{d}</span>
        ))}
        {cells.map((iso, i) => {
          if (!iso) return <span key={`blank-${i}`} aria-hidden />;
          const taken = unavailable.has(iso);
          const canCheckIn = !isCheckInDisabled(iso, unavailable, today);
          const canCheckOut = pickingCheckOut && checkIn ? isValidCheckOut(checkIn, iso, unavailable) : false;
          const enabled = canCheckIn || canCheckOut;
          const isStart = iso === checkIn;
          const isEnd = iso === checkOut;
          const inRange = Boolean(checkIn && checkOut && iso > checkIn && iso < checkOut);
          const day = Number(iso.slice(8));
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              aria-selected={isStart || isEnd}
              aria-label={`${formatStayDate(iso)}${taken ? ", booked" : ""}${isStart ? ", check-in" : ""}${isEnd ? ", check-out" : ""}`}
              disabled={!enabled}
              onClick={() => select(iso)}
              className={cn(
                "h-11 rounded-lg text-sm transition",
                isStart || isEnd
                  ? "bg-brand-evergreen font-semibold text-white"
                  : inRange
                    ? "bg-emerald-100 text-emerald-900"
                    : enabled
                      ? "hover:bg-emerald-50"
                      : "cursor-not-allowed text-slate-300",
                taken && !isStart && !isEnd && "bg-slate-100 line-through",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
        <span aria-hidden className="inline-block h-3 w-3 rounded bg-slate-100" /> Booked nights
        {checkIn && (
          <button type="button" onClick={() => onChange({ checkIn: null, checkOut: null })} className="ml-auto min-h-11 px-2 font-semibold text-slate-700 underline">
            Clear dates
          </button>
        )}
      </p>
    </div>
  );
}
