"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { logOrder, requestKey } from "@/api/storefront-requests";
import { Drawer } from "@/components/ui/drawer";
import { useNextStep } from "@/features/next-steps/next-step-provider";

import { addDays, daysBetween, formatNaira, lagosToday } from "./dates";
import { STAY_INVOICE_FEE_NOTE } from "./fee-note";
import type { PaidVia } from "./hotel-api";
import type { StayUnit } from "./types";

/** Log a booking taken by phone, WhatsApp or DM so the dates are blocked for everyone. */
export function LogStayBooking({ units, open, onClose }: { units: StayUnit[]; open: boolean; onClose: () => void }) {
  return (
    <Drawer open={open} onClose={onClose} title="Log a booking" description="For bookings taken by phone, WhatsApp or DM." size="max-w-md">
      {open && <LogStayBookingForm units={units} onDone={onClose} />}
    </Drawer>
  );
}

function LogStayBookingForm({ units, onDone }: { units: StayUnit[]; onDone: () => void }) {
  const queryClient = useQueryClient();
  const { completed } = useNextStep();
  const today = lagosToday();
  const [productId, setProductId] = useState<number>(units[0]?.product_id ?? 0);
  const [checkIn, setCheckIn] = useState(today);
  const [checkOut, setCheckOut] = useState(addDays(today, 1));
  const [guests, setGuests] = useState(1);
  const [rooms, setRooms] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [price, setPrice] = useState("");
  const [paidVia, setPaidVia] = useState<PaidVia | "">("");
  const unit = units.find((u) => u.product_id === productId);
  const nights = daysBetween(checkIn, checkOut);
  const suggested = unit && nights > 0 ? Number(unit.nightly_price) * nights : 0;

  const save = useMutation({
    mutationFn: () => logOrder({
      customer_name: name.trim(),
      customer_phone: phone.trim() || null,
      items: [{ product_id: productId, quantity: rooms, unit_price: price || String(suggested) }],
      check_in: checkIn,
      check_out: checkOut,
      guests,
      confirmed: Boolean(paidVia),
      paid_via: paidVia || null,
    }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["stays"] });
      void queryClient.invalidateQueries({ queryKey: requestKey });
      completed("stay_booking_logged", { productId });
      onDone();
    },
  });

  const hint = !unit ? "Choose a unit."
    : nights < 1 ? "Check-out must be after check-in."
    : daysBetween(today, checkIn) < 0 ? "Check-in can't be in the past."
    : !name.trim() ? "Enter the guest's name."
    : !(Number(price || suggested) > 0) ? "Enter the agreed price."
    : null;

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!hint) save.mutate(); }}>
      <label className="block text-sm font-medium">
        Unit
        <select value={productId} onChange={(e) => setProductId(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-lg border px-3">
          {units.map((u) => <option key={u.product_id} value={u.product_id}>{u.name}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium">
          Check-in
          <input type="date" value={checkIn} min={today} onChange={(e) => {
            setCheckIn(e.target.value);
            if (e.target.value && daysBetween(e.target.value, checkOut) < 1) setCheckOut(addDays(e.target.value, 1));
          }} className="mt-1 min-h-11 w-full rounded-lg border px-3" />
        </label>
        <label className="block text-sm font-medium">
          Check-out
          <input type="date" value={checkOut} min={addDays(checkIn || today, 1)} onChange={(e) => setCheckOut(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border px-3" />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-sm font-medium">
          Guests
          <input type="number" min={1} max={500} value={guests} onChange={(e) => setGuests(Math.max(1, Math.trunc(Number(e.target.value)) || 1))}
            className="mt-1 min-h-11 w-full rounded-lg border px-3" />
        </label>
        {unit && unit.units_available > 1 && (
          <label className="block text-sm font-medium">
            Rooms
            <input type="number" min={1} max={unit.units_available} value={rooms}
              onChange={(e) => setRooms(Math.min(unit.units_available, Math.max(1, Math.trunc(Number(e.target.value)) || 1)))}
              className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
        )}
      </div>
      <label className="block text-sm font-medium">
        Guest name
        <input value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" />
      </label>
      <label className="block text-sm font-medium">
        Guest phone <span className="font-normal text-brand-textMuted">(optional)</span>
        <input value={phone} inputMode="tel" maxLength={24} onChange={(e) => setPhone(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" />
      </label>
      <label className="block text-sm font-medium">
        Agreed price for the whole stay (₦{rooms > 1 ? ", per room" : ""})
        <input type="number" min="0" step="0.01" inputMode="decimal" value={price} placeholder={suggested ? String(suggested) : ""}
          onChange={(e) => setPrice(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-3" />
        <span className="mt-1 block text-xs font-normal text-brand-textMuted">
          {suggested ? `Nightly rate × ${nights} night${nights === 1 ? "" : "s"} is ${formatNaira(suggested)}. ` : ""}
          Cleaning and caution fees are added from the unit.
        </span>
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Has the guest paid?</legend>
        <div className="grid grid-cols-2 gap-2">
          {([["", "Not yet — send invoice"], ["transfer", "Paid by transfer"], ["cash", "Paid cash"], ["pos", "Paid by POS"]] as const).map(([value, label]) => (
            <label key={value || "unpaid"} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm ${paidVia === value ? "border-brand-evergreen bg-emerald-50" : ""}`}>
              <input type="radio" name="paid_via" checked={paidVia === value} onChange={() => setPaidVia(value)} />
              {label}
            </label>
          ))}
        </div>
        <p className="text-xs text-brand-textMuted">
          {paidVia
            ? "We send the guest the invoice, mark it paid and send their receipt. The dates are secured and the check-in details go out."
            : "We send the guest the invoice (WhatsApp or email) with your bank details or pay link. The dates are held for 2 hours and secured once they pay."}{" "}
          {STAY_INVOICE_FEE_NOTE}
        </p>
      </fieldset>
      {save.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(save.error, "Could not log this booking. Please try again.")}</p>}
      {hint && <p className="text-sm text-brand-textMuted">{hint}</p>}
      <button type="submit" disabled={Boolean(hint) || save.isPending} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
        {save.isPending ? "Saving…" : "Log booking"}
      </button>
    </form>
  );
}
