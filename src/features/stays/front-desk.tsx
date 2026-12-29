"use client";

import { useState } from "react";
import { DoorOpen, LogIn, LogOut, Moon, UserPlus } from "lucide-react";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { Drawer } from "@/components/ui/drawer";
import { useTeamRole } from "@/features/settings/use-team-role";

import { getStayUnits, staysKeys } from "./api";
import { BookingCard } from "./booking-card";
import { ROOM_STATUS_LABEL } from "./booking-hotel";
import { addDays, formatNaira, formatStayDate, lagosToday } from "./dates";
import { PAID_VIA_LABEL, STAY_INVOICE_FEE_NOTE } from "./fee-note";
import { getFrontDesk, getNightlyReport, getRoomBoard, hotelKeys, walkIn, type PaidVia } from "./hotel-api";
import type { StayBooking, StayUnit } from "./types";

type Tab = "arrivals" | "in_house" | "departures";

const TABS: { key: Tab; label: string; icon: typeof LogIn; empty: string }[] = [
  { key: "arrivals", label: "Arriving", icon: LogIn, empty: "No more arrivals today." },
  { key: "in_house", label: "In house", icon: DoorOpen, empty: "No guests checked in." },
  { key: "departures", label: "Leaving", icon: LogOut, empty: "No departures left today." },
];

/** Today at the desk: arrivals, guests in house, departures, walk-ins and the nightly numbers. */
export function FrontDesk() {
  const today = lagosToday();
  const { isAdmin } = useTeamRole();
  const [tab, setTab] = useState<Tab>("arrivals");
  const [walkInOpen, setWalkInOpen] = useState(false);
  const desk = useQuery({ queryKey: hotelKeys.frontDesk(today), queryFn: () => getFrontDesk(today), refetchInterval: 60_000 });
  const units = useQuery({ queryKey: staysKeys.units, queryFn: getStayUnits });

  if (desk.isLoading) return <p className="text-sm text-brand-textMuted">Loading today…</p>;
  if (desk.isError || !desk.data) return <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(desk.error, "Could not load the front desk.")}</p>;
  const lists: Record<Tab, StayBooking[]> = { arrivals: desk.data.arrivals, in_house: desk.data.in_house, departures: desk.data.departures };
  const activeUnits = (units.data ?? []).filter((u) => u.is_active);

  return (
    <div className="space-y-5">
      {isAdmin && activeUnits.length > 0 && (
        <button type="button" onClick={() => setWalkInOpen(true)}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-4 font-semibold text-white sm:w-auto">
          <UserPlus aria-hidden className="h-5 w-5" /> Walk-in guest
        </button>
      )}
      {desk.data.has_rooms && (
        <p className="text-sm text-brand-textMuted">
          Rooms: {Object.entries(desk.data.room_counts).map(([s, n]) => `${n} ${ROOM_STATUS_LABEL[s as keyof typeof ROOM_STATUS_LABEL].toLowerCase()}`).join(" · ")}
        </p>
      )}
      <div role="tablist" aria-label="Today" className="grid grid-cols-3 gap-2">
        {TABS.map((t) => (
          <button key={t.key} role="tab" type="button" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`flex min-h-14 flex-col items-center justify-center rounded-xl border text-sm font-semibold ${tab === t.key ? "border-brand-evergreen bg-brand-evergreen text-white" : "border-brand-border bg-white"}`}>
            <span className="flex items-center gap-1"><t.icon aria-hidden className="h-4 w-4" /> {t.label}</span>
            <span className="text-lg">{lists[t.key].length}</span>
          </button>
        ))}
      </div>
      <section role="tabpanel" aria-label={TABS.find((t) => t.key === tab)!.label}>
        {lists[tab].length === 0 ? (
          <p className="rounded-xl bg-white p-4 text-sm text-brand-textMuted">{TABS.find((t) => t.key === tab)!.empty}</p>
        ) : (
          <ul className="space-y-2">{lists[tab].map((b) => <BookingCard key={b.id} booking={b} canManage={isAdmin} />)}</ul>
        )}
      </section>
      {isAdmin && <NightlyReportCard date={today} />}
      {walkInOpen && <WalkInDrawer units={activeUnits} onClose={() => setWalkInOpen(false)} />}
    </div>
  );
}

function NightlyReportCard({ date }: { date: string }) {
  const report = useQuery({ queryKey: hotelKeys.report(date), queryFn: () => getNightlyReport(date) });
  if (!report.data) return null;
  const r = report.data;
  return (
    <section aria-labelledby="nightly" className="space-y-2 rounded-2xl border border-brand-border bg-white p-4">
      <h2 id="nightly" className="flex items-center gap-2 text-lg font-semibold"><Moon aria-hidden className="h-5 w-5" /> Tonight</h2>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-brand-textMuted">Occupancy</dt><dd className="text-xl font-bold">{r.occupancy_percent}% <span className="text-sm font-normal">({r.occupied} of {r.sellable})</span></dd></div>
        <div><dt className="text-brand-textMuted">Room revenue</dt><dd className="text-xl font-bold">{formatNaira(r.room_revenue)}</dd></div>
        <div><dt className="text-brand-textMuted">Arrivals · Departures</dt><dd className="font-semibold">{r.arrivals} · {r.departures}</dd></div>
        <div><dt className="text-brand-textMuted">Unpaid balances</dt><dd className="font-semibold">{formatNaira(r.outstanding_total)}</dd></div>
      </dl>
      {r.outstanding.length > 0 && (
        <ul className="text-sm">{r.outstanding.map((o) => <li key={o.booking_id}>{o.guest_name || "Guest"} · {o.unit_name}: {formatNaira(o.amount)}</li>)}</ul>
      )}
      {r.out_of_order.length > 0 && (
        <p className="text-sm">Out of order: {r.out_of_order.map((o) => `${o.name}${o.reason ? ` (${o.reason})` : ""}`).join(", ")}</p>
      )}
      <p className="text-xs text-brand-textMuted">We also send you this summary every night at 11pm.</p>
    </section>
  );
}

function WalkInDrawer({ units, onClose }: { units: StayUnit[]; onClose: () => void }) {
  const queryClient = useQueryClient();
  const today = lagosToday();
  const [productId, setProductId] = useState(units[0]?.product_id ?? 0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [checkOut, setCheckOut] = useState(addDays(today, 1));
  const [guests, setGuests] = useState(1);
  const [price, setPrice] = useState("");
  const [roomId, setRoomId] = useState<number | "">("");
  const [paidVia, setPaidVia] = useState<PaidVia | "">("");
  const board = useQuery({ queryKey: hotelKeys.rooms(today), queryFn: () => getRoomBoard(today) });
  const freeRooms = (board.data?.rooms ?? []).filter((r) => r.product_id === productId && !r.occupant && r.status !== "out_of_order");
  const create = useMutation({
    mutationFn: (override: boolean) => walkIn({
      product_id: productId, customer_name: name.trim(), customer_phone: phone.trim(), check_out: checkOut,
      guests, units: 1, unit_price: price || null, room_ids: roomId ? [roomId] : null, override,
      paid_via: paidVia || null,
    }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["stays"] }); },
  });
  const overrideNeeded = isAxiosError(create.error) && create.error.response?.status === 412;
  return (
    <Drawer open onClose={onClose} title="Walk-in guest" description="Book from today and check them straight in." size="max-w-md">
      {create.isSuccess ? (
        <div className="space-y-3">
          <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
            {create.data.guest_name || "Guest"} is checked in{create.data.rooms?.length ? ` to room ${create.data.rooms.map((r) => r.name).join(", ")}` : ""} until {formatStayDate(create.data.check_out)}.
            {create.data.nights_total && ` Total ${formatNaira(create.data.nights_total)}.`}{" "}
            {paidVia ? `The invoice was sent to the guest and marked paid (${PAID_VIA_LABEL[paidVia]}).` : "The invoice was sent to the guest to pay by transfer or pay link."}
          </p>
          {create.data.warnings?.map((w) => <p key={w} className="text-sm text-amber-900">{w}</p>)}
          <button type="button" onClick={onClose} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white">Done</button>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); create.mutate(false); }}>
          <label className="block text-sm font-medium">Room type
            <select value={productId} onChange={(e) => { setProductId(Number(e.target.value)); setRoomId(""); }} className="mt-1 min-h-11 w-full rounded-lg border bg-white px-3">
              {units.map((u) => <option key={u.product_id} value={u.product_id}>{u.name} · {formatNaira(u.nightly_price)}/night</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Guest name
            <input required value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
          <label className="block text-sm font-medium">Phone number
            <input required type="tel" inputMode="tel" value={phone} maxLength={24} onChange={(e) => setPhone(e.target.value)} placeholder="0803 000 0000" className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-medium">Check-out
              <input type="date" required min={addDays(today, 1)} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-2" />
            </label>
            <label className="text-sm font-medium">Guests
              <input type="number" min={1} max={50} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))} className="mt-1 min-h-11 w-full rounded-lg border px-3" />
            </label>
          </div>
          {freeRooms.length > 0 && (
            <label className="block text-sm font-medium">Room
              <select value={roomId} onChange={(e) => setRoomId(e.target.value ? Number(e.target.value) : "")} className="mt-1 min-h-11 w-full rounded-lg border bg-white px-3">
                <option value="">Pick the best ready room for me</option>
                {freeRooms.map((r) => <option key={r.id} value={r.id}>Room {r.name} · {ROOM_STATUS_LABEL[r.status]}</option>)}
              </select>
            </label>
          )}
          <label className="block text-sm font-medium">Agreed total for the nights (₦, optional)
            <input type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Leave empty to use your prices" className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Has the guest paid?</legend>
            <div className="grid grid-cols-2 gap-2">
              {([["", "Not yet — send invoice"], ["cash", "Paid cash"], ["transfer", "Paid by transfer"], ["pos", "Paid by POS"]] as const).map(([value, label]) => (
                <label key={value || "unpaid"} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm ${paidVia === value ? "border-brand-evergreen bg-emerald-50" : ""}`}>
                  <input type="radio" name="paid_via" checked={paidVia === value} onChange={() => setPaidVia(value)} />
                  {label}
                </label>
              ))}
            </div>
            <p className="text-xs text-brand-textMuted">
              Either way the guest gets the invoice on WhatsApp or email. Paid now: it&apos;s marked paid and they get a receipt. {STAY_INVOICE_FEE_NOTE}
            </p>
          </fieldset>
          {create.isError && (
            <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
              <p>{getApiErrorMessage(create.error, "Could not book the walk-in. Please try again.")}</p>
              {overrideNeeded && (
                <button type="button" onClick={() => create.mutate(true)} className="mt-2 min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white">Use this room anyway</button>
              )}
            </div>
          )}
          <button type="submit" disabled={create.isPending || !name.trim() || !phone.trim()} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
            {create.isPending ? "Booking…" : "Book and check in"}
          </button>
        </form>
      )}
    </Drawer>
  );
}
