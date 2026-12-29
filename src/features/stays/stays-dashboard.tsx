"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, BedDouble, CalendarDays, ChevronLeft, ChevronRight, LogIn, LogOut, PhoneCall, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { useTeamRole } from "@/features/settings/use-team-role";

import { getStayCalendar, getStayToday, getStayUnits, staysKeys } from "./api";
import { BookingCard } from "./booking-card";
import { UnitCalendarSync } from "./calendar-sync";
import { formatStayRange, lagosToday, monthLabel, monthStart } from "./dates";
import { LogStayBooking } from "./log-stay-booking";
import type { StayBooking, StayState } from "./types";
import { UnitOccupancy } from "./unit-occupancy";

export const ADD_STAY_HREF = "/dashboard/inventory?create=1&assistant=product&type=stay";

const FILTERS: { key: "upcoming" | StayState | "all"; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "held", label: "Held" },
  { key: "awaiting_confirmation", label: "To confirm" },
  { key: "secured", label: "Secured" },
  { key: "all", label: "All" },
];

export function StaysDashboard() {
  const today = lagosToday();
  const { isAdmin } = useTeamRole();
  const [offset, setOffset] = useState(0);
  const [logOpen, setLogOpen] = useState(false);
  const month = monthStart(today, offset);
  const nextMonth = monthStart(today, offset + 1);

  const units = useQuery({ queryKey: staysKeys.units, queryFn: getStayUnits });
  const todayQuery = useQuery({ queryKey: staysKeys.today(today), queryFn: () => getStayToday(today), enabled: Boolean(units.data?.length) });
  const calendar = useQuery({
    queryKey: staysKeys.calendar(month, nextMonth),
    queryFn: () => getStayCalendar(month, nextMonth),
    enabled: Boolean(units.data?.length),
  });

  if (units.isLoading) return <p className="py-10 text-center text-sm text-brand-textMuted">Loading your stays…</p>;
  if (units.isError) {
    return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{getApiErrorMessage(units.error, "Could not load your stays. Please refresh.")}</p>;
  }
  const list = units.data ?? [];
  const activeUnits = list.filter((u) => u.is_active);

  if (list.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-brand-border bg-white p-6 text-center">
        <BedDouble aria-hidden className="mx-auto h-10 w-10 text-brand-jadeText" />
        <h2 className="mt-3 text-lg font-semibold">Add your first apartment or room</h2>
        <p className="mt-1 text-sm text-brand-textMuted">
          Set the nightly price and rules once. Guests pick dates on your store, and double bookings are blocked for you.
        </p>
        <Link href={ADD_STAY_HREF} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-evergreen px-5 font-semibold text-white">
          <Plus aria-hidden className="h-4 w-4" /> Add a stay
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {isAdmin && activeUnits.length > 0 && (
          <button type="button" onClick={() => setLogOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand-evergreen px-4 font-semibold text-white">
            <PhoneCall aria-hidden className="h-4 w-4" /> Log a booking
          </button>
        )}
        <Link href={ADD_STAY_HREF} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-border bg-white px-4 font-semibold">
          <Plus aria-hidden className="h-4 w-4" /> Add a stay
        </Link>
        <a href="#calendar-sync" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-border bg-white px-4 font-semibold">
          <CalendarDays aria-hidden className="h-4 w-4" /> Airbnb / Booking.com sync
        </a>
      </div>

      <OverbookedBanner bookings={[...(todayQuery.data?.arrivals ?? []), ...(todayQuery.data?.departures ?? []), ...(calendar.data?.bookings ?? [])]} />

      <TodaySection loading={todayQuery.isLoading} arrivals={todayQuery.data?.arrivals ?? []} departures={todayQuery.data?.departures ?? []} canManage={isAdmin} />

      <section aria-labelledby="stays-calendar" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="stays-calendar" className="text-lg font-semibold">Calendar</h2>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Previous month" disabled={offset <= -3} onClick={() => setOffset((o) => o - 1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border bg-white disabled:opacity-40">
              <ChevronLeft aria-hidden className="h-5 w-5" />
            </button>
            <span className="min-w-32 text-center text-sm font-medium" aria-live="polite">{monthLabel(month)}</span>
            <button type="button" aria-label="Next month" disabled={offset >= 12} onClick={() => setOffset((o) => o + 1)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border bg-white disabled:opacity-40">
              <ChevronRight aria-hidden className="h-5 w-5" />
            </button>
          </div>
        </div>
        <p className="text-sm text-brand-textMuted">Tap a night to see who is staying or to block it for repairs or personal use.</p>
        {calendar.isLoading && <p className="text-sm text-brand-textMuted">Loading calendar…</p>}
        {calendar.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(calendar.error, "Could not load the calendar.")}</p>}
        {calendar.data?.units.map((unit) => (
          <UnitOccupancy key={`${unit.product_id}-${month}`} unit={unit} calendar={calendar.data} month={month} today={today} canManage={isAdmin} />
        ))}
      </section>

      {calendar.data && <BookingsList bookings={calendar.data.bookings} monthName={monthLabel(month)} today={today} canManage={isAdmin} />}

      <section id="calendar-sync" aria-labelledby="calendar-sync-title" className="scroll-mt-20 space-y-3">
        <h2 id="calendar-sync-title" className="text-lg font-semibold">Sync with Airbnb and Booking.com</h2>
        <p className="text-sm text-brand-textMuted">
          Link calendars both ways so a night booked on one site is closed on the others. This stops double bookings.
        </p>
        {list.map((unit) => <UnitCalendarSync key={unit.product_id} unit={unit} canManage={isAdmin} />)}
      </section>

      <LogStayBooking units={activeUnits} open={logOpen} onClose={() => setLogOpen(false)} />
    </div>
  );
}

function OverbookedBanner({ bookings }: { bookings: StayBooking[] }) {
  const clashes = [...new Map(bookings.filter((b) => b.overbooked && b.state !== "cancelled").map((b) => [b.id, b])).values()];
  if (clashes.length === 0) return null;
  return (
    <section role="alert" aria-labelledby="stays-overbooked" className="space-y-2 rounded-2xl border-2 border-red-300 bg-red-50 p-4 text-red-900">
      <h2 id="stays-overbooked" className="flex items-center gap-2 text-lg font-bold">
        <AlertTriangle aria-hidden className="h-5 w-5" /> Double booking: action needed
      </h2>
      <p className="text-sm">
        {clashes.length === 1 ? "A guest" : `${clashes.length} guests`} paid after their hold ended, and the nights were taken meanwhile. They have not been sent the address yet. For each one, either:
      </p>
      <ol className="list-decimal space-y-1 pl-5 text-sm">
        <li>Free the nights (cancel or move the other booking, or remove the block), then tap “Dates are free now”, or</li>
        <li>Cancel this booking and refund the guest yourself.</li>
      </ol>
      <ul className="space-y-2">
        {clashes.map((b) => (
          <li key={b.id}>
            <Link href={`/dashboard/stays/bookings/${b.id}`} className="flex min-h-11 items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-red-900">
              <span>{b.guest_name || "Guest"} · {b.unit_name} · {formatStayRange(b.check_in, b.check_out)}</span>
              <span aria-hidden>Resolve →</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TodaySection({ loading, arrivals, departures, canManage }: { loading: boolean; arrivals: StayBooking[]; departures: StayBooking[]; canManage: boolean }) {
  return (
    <section aria-labelledby="stays-today" className="space-y-3">
      <h2 id="stays-today" className="text-lg font-semibold">Today</h2>
      {loading ? (
        <p className="text-sm text-brand-textMuted">Loading…</p>
      ) : arrivals.length === 0 && departures.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-sm text-brand-textMuted">No check-ins or check-outs today.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><LogIn aria-hidden className="h-4 w-4" /> Arriving ({arrivals.length})</h3>
            <ul className="space-y-2">{arrivals.map((b) => <BookingCard key={b.id} booking={b} canManage={canManage} />)}</ul>
          </div>
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><LogOut aria-hidden className="h-4 w-4" /> Leaving ({departures.length})</h3>
            <ul className="space-y-2">{departures.map((b) => <BookingCard key={b.id} booking={b} canManage={canManage} />)}</ul>
          </div>
        </div>
      )}
    </section>
  );
}

function BookingsList({ bookings, monthName, today, canManage }: { bookings: StayBooking[]; monthName: string; today: string; canManage: boolean }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("upcoming");
  const shown = bookings
    .filter((b) => filter === "all" ? true
      : filter === "upcoming" ? b.check_out >= today && b.state !== "cancelled" && b.state !== "expired"
      : b.state === filter)
    .sort((a, b) => a.check_in.localeCompare(b.check_in));
  return (
    <section aria-labelledby="stays-bookings" className="space-y-3">
      <h2 id="stays-bookings" className="text-lg font-semibold">Bookings in {monthName}</h2>
      <div role="group" aria-label="Filter bookings" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
            className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${filter === f.key ? "border-brand-evergreen bg-brand-evergreen text-white" : "border-brand-border bg-white"}`}>
            {f.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-sm text-brand-textMuted">No bookings here.</p>
      ) : (
        <ul className="space-y-2">{shown.map((b) => <BookingCard key={b.id} booking={b} canManage={canManage} />)}</ul>
      )}
    </section>
  );
}
