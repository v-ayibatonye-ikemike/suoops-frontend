"use client";

import { useState } from "react";
import Link from "next/link";
import { isAxiosError } from "axios";
import { AlertTriangle, BedDouble, Flag, IdCard } from "lucide-react";
import { useMutation, useQueries, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { Drawer } from "@/components/ui/drawer";

import { addDays, daysBetween, formatNaira, formatStayDate, lagosToday } from "./dates";
import { STAY_INVOICE_FEE_NOTE } from "./fee-note";
import {
  assignRooms,
  changeBalance,
  checkIn,
  checkOut,
  extendStay,
  flagGuest,
  getGuestIdFile,
  getRoomBoard,
  hotelKeys,
  reviewGuestId,
} from "./hotel-api";
import type { BalanceStatus, FlagReason, RoomBoard, RoomStatus, StayBooking } from "./types";

export const ROOM_STATUS_LABEL: Record<RoomStatus, string> = {
  dirty: "Dirty",
  cleaning: "Cleaning",
  clean: "Clean",
  ready: "Ready",
  out_of_order: "Out of order",
};

export const ROOM_STATUS_STYLE: Record<RoomStatus, string> = {
  dirty: "bg-red-100 text-red-900 border-red-300",
  cleaning: "bg-amber-100 text-amber-900 border-amber-300",
  clean: "bg-sky-100 text-sky-900 border-sky-300",
  ready: "bg-emerald-100 text-emerald-900 border-emerald-300",
  out_of_order: "bg-slate-200 text-slate-800 border-slate-400",
};

export const FLAG_LABEL: Record<FlagReason, string> = {
  late_checkout: "Late check-out",
  damage: "Damage",
  noise: "Noise",
  unpaid: "Didn't pay",
  other: "Other",
};

const BALANCE_LABEL: Record<BalanceStatus, string> = {
  deposit_unpaid: "Deposit not paid yet",
  not_sent: "Deposit paid · balance invoice not sent yet",
  due: "Balance due before arrival",
  overdue: "Balance overdue",
  paid: "Paid in full",
  waived: "Balance waived",
};

const BALANCE_STYLE: Record<BalanceStatus, string> = {
  deposit_unpaid: "text-amber-900",
  not_sent: "text-amber-900",
  due: "text-sky-900",
  overdue: "font-semibold text-red-800",
  paid: "text-emerald-800",
  waived: "text-emerald-800",
};

const lagosDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  }).format(new Date(iso));

/** 412 = "room not ready, assign anyway?" — the desk may override after a warning. */
const needsOverride = (error: unknown) => isAxiosError(error) && error.response?.status === 412;

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: ["stays"] });
}

/** Rooms, guest flags, ID check, balance, and front-desk actions on a booking card. */
export function BookingHotelPanel({ booking, canManage }: { booking: StayBooking; canManage: boolean }) {
  const invalidate = useInvalidate();
  const [warnings, setWarnings] = useState<string[]>([]);
  const [drawer, setDrawer] = useState<"assign" | "extend" | "flag" | "balance" | null>(null);
  const [confirmOut, setConfirmOut] = useState(false);
  const today = lagosToday();
  const active = booking.state === "secured" || booking.state === "awaiting_confirmation" || booking.state === "held";
  const inHouse = Boolean(booking.checked_in_at) && !booking.checked_out_at;
  const canCheckIn = canManage && active && !booking.checked_in_at && booking.check_in <= today && today < booking.check_out;

  const checkin = useMutation({
    mutationFn: (override: boolean) => checkIn(booking.id, { override }),
    onSuccess: (data) => { setWarnings(data.warnings ?? []); invalidate(); },
  });
  const leavingEarly = inHouse && today < booking.check_out && daysBetween(booking.check_in, today) >= 0
    && daysBetween(today, booking.check_out) > (today === booking.check_in ? 1 : 0);
  const checkout = useMutation({
    mutationFn: (release: boolean) => checkOut(booking.id, release),
    onSuccess: (data) => {
      setConfirmOut(false);
      const early = data.early_checkout;
      if (early?.released) {
        setWarnings([
          `Freed ${early.unused_nights} unused night${early.unused_nights === 1 ? "" : "s"} (${formatNaira(early.unused_amount)}).`,
          ...early.adjustments,
        ]);
      }
      invalidate();
    },
  });
  const canChangeBalance = canManage && booking.balance && ["not_sent", "due", "overdue"].includes(booking.balance.status)
    && !booking.checked_out_at;

  const rooms = booking.rooms ?? [];
  const flags = booking.flags ?? [];
  return (
    <div className="mt-2 space-y-2 text-sm">
      {flags.length > 0 && (
        <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-950">
          <p className="flex items-center gap-1 font-semibold"><Flag aria-hidden className="h-4 w-4" /> You flagged this guest before</p>
          <ul className="mt-1 list-disc pl-5">
            {flags.slice(0, 3).map((f) => (
              <li key={f.id}>{FLAG_LABEL[f.reason]}{f.note ? `: ${f.note}` : ""}{f.created_at ? ` (${formatStayDate(f.created_at.slice(0, 10))})` : ""}</li>
            ))}
          </ul>
        </div>
      )}

      {(rooms.length > 0 || booking.checked_in_at) && (
        <p className="flex flex-wrap items-center gap-1">
          <BedDouble aria-hidden className="h-4 w-4" />
          {rooms.length > 0 ? rooms.map((r) => (
            <span key={r.id} className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${ROOM_STATUS_STYLE[r.status]}`}>
              Room {r.name}
            </span>
          )) : <span className="text-brand-textMuted">No room assigned</span>}
          {booking.checked_in_at && <span className="text-brand-textMuted">· In {lagosDateTime(booking.checked_in_at)}</span>}
          {booking.checked_out_at && <span className="text-brand-textMuted">· Out {lagosDateTime(booking.checked_out_at)}</span>}
        </p>
      )}

      {booking.balance && booking.state !== "cancelled" && (
        <p className={BALANCE_STYLE[booking.balance.status]}>
          {BALANCE_LABEL[booking.balance.status]}
          {booking.balance.status !== "paid" && ` · ${formatNaira(booking.balance.amount)}`}
          {booking.balance.due_at && !["paid", "waived"].includes(booking.balance.status) && ` · due ${lagosDateTime(booking.balance.due_at)}`}
          {canChangeBalance && (
            <button type="button" onClick={() => setDrawer("balance")} className="ml-2 min-h-11 px-1 font-semibold underline">
              Change balance
            </button>
          )}
        </p>
      )}
      {!booking.balance && booking.suggested_deposit && booking.payment_status === "not_invoiced" && canManage && (
        <p className="text-brand-textMuted">Suggested deposit: {formatNaira(booking.suggested_deposit)} (set when you send the invoice).</p>
      )}

      {booking.id_check && <IdCheckRow booking={booking} canManage={canManage} />}

      {booking.overdue_checkout && (
        <p role="alert" className="flex items-center gap-1 font-semibold text-red-800">
          <AlertTriangle aria-hidden className="h-4 w-4" /> Check-out was due on {formatStayDate(booking.check_out)}
        </p>
      )}

      {warnings.length > 0 && (
        <ul role="status" className="rounded-lg bg-amber-50 p-2 text-amber-900">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
      )}
      {checkin.isError && (
        <div role="alert" className="rounded-lg bg-red-50 p-2 text-red-900">
          <p>{getApiErrorMessage(checkin.error, "Could not check in. Please try again.")}</p>
          {needsOverride(checkin.error) && (
            <button type="button" onClick={() => checkin.mutate(true)} className="mt-1 min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white">
              Check in anyway
            </button>
          )}
        </div>
      )}
      {checkout.isError && <p role="alert" className="text-red-800">{getApiErrorMessage(checkout.error, "Could not check out. Please try again.")}</p>}

      {canManage && active && (
        <div className="flex flex-wrap gap-2">
          {canCheckIn && (
            <button type="button" disabled={checkin.isPending} onClick={() => checkin.mutate(false)}
              className="min-h-11 rounded-lg bg-brand-evergreen px-3 font-semibold text-white disabled:opacity-50">
              {checkin.isPending ? "Checking in…" : "Check in"}
            </button>
          )}
          {inHouse && !confirmOut && (
            <button type="button" onClick={() => setConfirmOut(true)} className="min-h-11 rounded-lg bg-brand-evergreen px-3 font-semibold text-white">
              Check out
            </button>
          )}
          {!booking.checked_out_at && booking.check_out >= today && (
            <button type="button" onClick={() => setDrawer("assign")} className="min-h-11 rounded-lg border border-brand-border px-3 font-semibold">
              {rooms.length ? "Change room" : "Assign room"}
            </button>
          )}
          {(inHouse || (booking.state === "secured" && !booking.checked_out_at)) && (
            <button type="button" onClick={() => setDrawer("extend")} className="min-h-11 rounded-lg border border-brand-border px-3 font-semibold">
              Extend stay
            </button>
          )}
        </div>
      )}
      {canManage && (booking.guest_phone || booking.guest_email) && (
        <button type="button" onClick={() => setDrawer("flag")} className="inline-flex min-h-11 items-center gap-1 px-1 font-medium text-brand-textMuted underline">
          <Flag aria-hidden className="h-4 w-4" /> Flag guest (private note)
        </button>
      )}
      {confirmOut && (
        <div role="alertdialog" aria-label="Check out" className="rounded-lg bg-slate-50 p-3">
          <p>Check {booking.guest_name || "the guest"} out now? Their room is marked dirty and a cleaning task is created.</p>
          {leavingEarly && (
            <p className="mt-2 text-amber-900">
              They&apos;re leaving before {formatStayDate(booking.check_out)}. You can free the unused nights and take them off
              the bill: unpaid invoices are corrected and re-sent; anything already paid is shown so you can refund it.
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            {leavingEarly && (
              <button type="button" disabled={checkout.isPending} onClick={() => checkout.mutate(true)} className="min-h-11 rounded-lg bg-brand-evergreen px-3 font-semibold text-white disabled:opacity-50">
                Check out and credit unused nights
              </button>
            )}
            <button type="button" disabled={checkout.isPending} onClick={() => checkout.mutate(false)}
              className={`min-h-11 rounded-lg px-3 font-semibold disabled:opacity-50 ${leavingEarly ? "border border-brand-border" : "bg-brand-evergreen text-white"}`}>
              {checkout.isPending ? "Checking out…" : leavingEarly ? "Check out, keep the bill" : "Yes, check out"}
            </button>
            <button type="button" onClick={() => setConfirmOut(false)} className="min-h-11 rounded-lg px-3 font-semibold">Not yet</button>
          </div>
        </div>
      )}
      {drawer === "assign" && <AssignRoomDrawer booking={booking} onClose={() => setDrawer(null)} onWarnings={setWarnings} />}
      {drawer === "extend" && <ExtendDrawer booking={booking} onClose={() => setDrawer(null)} />}
      {drawer === "flag" && <FlagDrawer booking={booking} onClose={() => setDrawer(null)} />}
      {drawer === "balance" && <BalanceDrawer booking={booking} onClose={() => setDrawer(null)} />}
    </div>
  );
}

function IdCheckRow({ booking, canManage }: { booking: StayBooking; canManage: boolean }) {
  const invalidate = useInvalidate();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const status = booking.id_check!.status;
  const view = useMutation({
    mutationFn: () => getGuestIdFile(booking.id),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
  });
  const review = useMutation({
    mutationFn: (approve: boolean) => reviewGuestId(booking.id, approve, approve ? undefined : note.trim()),
    onSuccess: () => { setRejecting(false); invalidate(); },
  });
  const text = {
    required: "Waiting for the guest's ID. The address is held back until you approve it.",
    submitted: "Guest uploaded their ID. Check it, then approve to send the check-in details.",
    approved: "ID approved.",
    rejected: "ID rejected. The guest has been asked to upload it again.",
  }[status];
  return (
    <div className={`rounded-lg p-2 ${status === "submitted" ? "bg-sky-50 text-sky-950" : status === "approved" ? "text-emerald-800" : "bg-slate-50"}`}>
      <p className="flex items-center gap-1"><IdCard aria-hidden className="h-4 w-4 shrink-0" /> {text}</p>
      {canManage && status === "submitted" && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={view.isPending} onClick={() => view.mutate()} className="min-h-11 rounded-lg border border-brand-border bg-white px-3 font-semibold">
            {view.isPending ? "Opening…" : "View ID"}
          </button>
          <button type="button" disabled={review.isPending} onClick={() => review.mutate(true)} className="min-h-11 rounded-lg bg-brand-evergreen px-3 font-semibold text-white disabled:opacity-50">
            Approve
          </button>
          {!rejecting && (
            <button type="button" onClick={() => setRejecting(true)} className="min-h-11 rounded-lg px-3 font-semibold text-red-700">Reject</button>
          )}
        </div>
      )}
      {rejecting && (
        <form className="mt-2 space-y-2" onSubmit={(e) => { e.preventDefault(); review.mutate(false); }}>
          <label className="block font-medium">
            Tell the guest why (optional)
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. The photo is blurry"
              className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
          <button type="submit" disabled={review.isPending} className="min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white disabled:opacity-50">Reject ID</button>
        </form>
      )}
      {(view.isError || review.isError) && (
        <p role="alert" className="mt-1 text-red-800">{getApiErrorMessage(view.error ?? review.error, "Something went wrong. Please try again.")}</p>
      )}
    </div>
  );
}

/** Nights of a stay, `[check_in, check_out)`, capped to keep the hint light. */
export function stayNights(checkIn: string, checkOut: string, cap = 31): string[] {
  const count = Math.min(Math.max(daysBetween(checkIn, checkOut), 0), cap);
  return Array.from({ length: count }, (_, i) => addDays(checkIn, i));
}

/** First night each room is held by another booking (or out of order) across the given nightly boards. */
export function roomClashes(boards: (RoomBoard | undefined)[], bookingId: number) {
  const out = new Map<number, { kind: "taken" | "out_of_order"; night: string }>();
  for (const board of boards) {
    for (const room of board?.rooms ?? []) {
      if (out.has(room.id)) continue;
      if (room.occupant && room.occupant.booking_id !== bookingId) out.set(room.id, { kind: "taken", night: board!.date });
      else if (room.status === "out_of_order") out.set(room.id, { kind: "out_of_order", night: board!.date });
    }
  }
  return out;
}

function AssignRoomDrawer({ booking, onClose, onWarnings }: { booking: StayBooking; onClose: () => void; onWarnings: (w: string[]) => void }) {
  const invalidate = useInvalidate();
  // The server checks every night of the stay, so the hint does too (one board per night, capped).
  const nights = stayNights(booking.check_in, booking.check_out);
  const boards = useQueries({
    queries: nights.map((night) => ({ queryKey: hotelKeys.rooms(night), queryFn: () => getRoomBoard(night) })),
  });
  const board = boards[0] ?? { isLoading: false, data: undefined };
  const clash = roomClashes(boards.map((b) => b.data), booking.id);
  const [picked, setPicked] = useState<number[]>(() => (booking.rooms ?? []).map((r) => r.id));
  const assign = useMutation({
    mutationFn: (override: boolean) => assignRooms(booking.id, picked, override),
    onSuccess: (data) => { onWarnings(data.warnings ?? []); invalidate(); onClose(); },
  });
  const rooms = (board.data?.rooms ?? []).filter((r) => r.product_id === booking.product_id);
  const toggle = (id: number) => setPicked((p) => p.includes(id) ? p.filter((x) => x !== id)
    : booking.units > 1 ? [...p, id].slice(-booking.units) : [id]);
  return (
    <Drawer open onClose={onClose} title={`Room for ${booking.guest_name || "guest"}`} size="max-w-md">
      <div className="space-y-3">
        <p className="text-sm text-brand-textMuted">
          {booking.unit_name} · {booking.units > 1 ? `pick ${booking.units} rooms` : "pick a room"}. Rooms already booked for these nights can’t be chosen.
        </p>
        {board.isLoading && <p className="text-sm">Loading rooms…</p>}
        {board.data && rooms.length === 0 && <p className="text-sm">No rooms set up for this unit yet. Add room numbers under Prices &amp; rooms.</p>}
        <div className="grid grid-cols-3 gap-2">
          {rooms.map((room) => {
            const why = clash.get(room.id);
            const taken = Boolean(why);
            const on = picked.includes(room.id);
            return (
              <button key={room.id} type="button" aria-pressed={on} disabled={Boolean(taken)} onClick={() => toggle(room.id)}
                className={`min-h-16 rounded-xl border-2 p-2 text-left disabled:opacity-40 ${on ? "border-brand-evergreen ring-2 ring-brand-evergreen" : ""} ${ROOM_STATUS_STYLE[room.status]}`}>
                <span className="block text-lg font-bold">{room.name}</span>
                <span className="block text-xs">
                  {why ? `${why.kind === "taken" ? "Taken" : "Out of order"} ${formatStayDate(why.night)}` : ROOM_STATUS_LABEL[room.status]}
                </span>
              </button>
            );
          })}
        </div>
        {assign.isError && (
          <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">
            <p>{getApiErrorMessage(assign.error, "Could not assign the room. Please try again.")}</p>
            {needsOverride(assign.error) && (
              <button type="button" onClick={() => assign.mutate(true)} className="mt-2 min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white">
                Assign anyway
              </button>
            )}
          </div>
        )}
        <button type="button" disabled={!picked.length || assign.isPending} onClick={() => assign.mutate(false)}
          className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
          {assign.isPending ? "Saving…" : "Save room"}
        </button>
      </div>
    </Drawer>
  );
}

function ExtendDrawer({ booking, onClose }: { booking: StayBooking; onClose: () => void }) {
  const invalidate = useInvalidate();
  const [date, setDate] = useState(addDays(booking.check_out, 1));
  const [price, setPrice] = useState("");
  const extend = useMutation({
    mutationFn: () => extendStay(booking.id, { check_out: date, unit_price: price ? price : null }),
    onSuccess: () => { invalidate(); },
  });
  return (
    <Drawer open onClose={onClose} title="Extend stay" size="max-w-md">
      {extend.isSuccess ? (
        <div className="space-y-3">
          <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
            Extended to {formatStayDate(date)}. An invoice for {formatNaira(extend.data.extra_amount)} for the extra nights was sent to the guest.
          </p>
          <Link href={`/dashboard/invoices/${encodeURIComponent(extend.data.extra_invoice_id)}`} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand-evergreen font-semibold text-white">
            Open invoice
          </Link>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); extend.mutate(); }}>
          <p className="text-sm text-brand-textMuted">
            Currently checking out {formatStayDate(booking.check_out)}. We check the extra nights are free, then bill them on a new invoice
            sent to the guest. {STAY_INVOICE_FEE_NOTE}
          </p>
          <label className="block text-sm font-medium">
            New check-out date
            <input type="date" required min={addDays(booking.check_out, 1)} value={date} onChange={(e) => setDate(e.target.value)}
              className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
          <label className="block text-sm font-medium">
            Total for the extra nights (₦, optional)
            <input type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)}
              placeholder="Leave empty to use your nightly prices" className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
          {extend.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(extend.error, "Could not extend. Please try again.")}</p>}
          <button type="submit" disabled={extend.isPending} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
            {extend.isPending ? "Extending…" : "Extend and bill"}
          </button>
        </form>
      )}
    </Drawer>
  );
}

function BalanceDrawer({ booking, onClose }: { booking: StayBooking; onClose: () => void }) {
  const invalidate = useInvalidate();
  const [amount, setAmount] = useState(booking.balance?.amount ?? "");
  const change = useMutation({
    mutationFn: (body: { amount: string } | { waive: true }) => changeBalance(booking.id, body),
    onSuccess: () => { invalidate(); onClose(); },
  });
  return (
    <Drawer open onClose={onClose} title="Change the balance" size="max-w-md">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); change.mutate({ amount }); }}>
        <p className="text-sm text-brand-textMuted">
          The unpaid balance invoice is cancelled and a new one for the new amount is sent to the guest, with the same
          due time and reminders. A refundable caution fee stays on the balance. {STAY_INVOICE_FEE_NOTE}
        </p>
        <label className="block text-sm font-medium">
          New balance (₦)
          <input type="number" required min="100" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border px-3" />
        </label>
        {change.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(change.error, "Could not change the balance.")}</p>}
        <button type="submit" disabled={change.isPending || !(Number(amount) > 0)} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
          {change.isPending ? "Saving…" : "Send new balance invoice"}
        </button>
        <button type="button" disabled={change.isPending} onClick={() => change.mutate({ waive: true })}
          className="min-h-11 w-full rounded-xl border border-brand-border font-semibold disabled:opacity-50">
          Waive the balance (guest owes nothing more)
        </button>
      </form>
    </Drawer>
  );
}

function FlagDrawer({ booking, onClose }: { booking: StayBooking; onClose: () => void }) {
  const invalidate = useInvalidate();
  const [reason, setReason] = useState<FlagReason>("late_checkout");
  const [note, setNote] = useState("");
  const flag = useMutation({
    mutationFn: () => flagGuest(booking.id, reason, note.trim()),
    onSuccess: () => { invalidate(); onClose(); },
  });
  return (
    <Drawer open onClose={onClose} title="Flag this guest" size="max-w-md">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); flag.mutate(); }}>
        <p className="text-sm text-brand-textMuted">
          A private note for you and your admins. It shows on this guest’s future bookings (same phone or email). Guests never see it. Keep it factual.
        </p>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="sr-only">Reason</legend>
          {(Object.keys(FLAG_LABEL) as FlagReason[]).map((r) => (
            <label key={r} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 ${reason === r ? "border-brand-jade bg-emerald-50" : "border-brand-border"}`}>
              <input type="radio" name="flag-reason" checked={reason === r} onChange={() => setReason(r)} /> {FLAG_LABEL[r]}
            </label>
          ))}
        </fieldset>
        <label className="block text-sm font-medium">
          Note
          <textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} rows={3}
            placeholder="e.g. Left 3 hours late without asking" className="mt-1 w-full rounded-lg border p-3" />
        </label>
        {flag.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(flag.error, "Could not save. Please try again.")}</p>}
        <button type="submit" disabled={flag.isPending} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
          {flag.isPending ? "Saving…" : "Save flag"}
        </button>
      </form>
    </Drawer>
  );
}
