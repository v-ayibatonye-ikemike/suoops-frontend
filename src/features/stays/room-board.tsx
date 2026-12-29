"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { Drawer } from "@/components/ui/drawer";

import { ROOM_STATUS_LABEL, ROOM_STATUS_STYLE } from "./booking-hotel";
import { addDays, formatStayDate, lagosToday } from "./dates";
import { finishHousekeeping, getHousekeeping, getRoomBoard, hotelKeys, setRoomStatus } from "./hotel-api";
import type { RoomStatus, StayRoom } from "./types";

/** The usual housekeeping flow, in order. Out of order is separate (needs a reason). */
const FLOW: RoomStatus[] = ["dirty", "cleaning", "clean", "ready"];

/** Mobile-first room status board: housekeeping taps a room, then the new status. */
export function RoomBoard() {
  const today = lagosToday();
  const board = useQuery({ queryKey: hotelKeys.rooms(today), queryFn: () => getRoomBoard(today), refetchInterval: 60_000 });
  const [open, setOpen] = useState<StayRoom | null>(null);
  if (board.isLoading) return <p className="text-sm text-brand-textMuted">Loading rooms…</p>;
  if (board.isError || !board.data) return <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(board.error, "Could not load rooms.")}</p>;
  const { rooms, units, counts } = board.data;
  if (rooms.length === 0) {
    return <p className="rounded-xl bg-white p-4 text-sm">No room numbers yet. The owner can add them under Prices &amp; rooms.</p>;
  }
  return (
    <div className="space-y-5">
      <ul aria-label="Room counts" className="flex flex-wrap gap-2 text-sm">
        {([...FLOW, "out_of_order"] as RoomStatus[]).map((s) => (
          <li key={s} className={`rounded-full border px-3 py-1 font-semibold ${ROOM_STATUS_STYLE[s]}`}>{ROOM_STATUS_LABEL[s]}: {counts[s] ?? 0}</li>
        ))}
      </ul>
      {units.map((unit) => {
        const unitRooms = rooms.filter((r) => r.product_id === unit.product_id);
        if (!unitRooms.length) return null;
        return (
          <section key={unit.product_id} aria-labelledby={`board-${unit.product_id}`} className="space-y-2">
            <h2 id={`board-${unit.product_id}`} className="font-semibold">{unit.name}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {unitRooms.map((room) => (
                <button key={room.id} type="button" onClick={() => setOpen(room)}
                  className={`min-h-24 rounded-2xl border-2 p-3 text-left ${ROOM_STATUS_STYLE[room.status]}`}>
                  <span className="block text-2xl font-bold">{room.name}</span>
                  <span className="block font-semibold">{ROOM_STATUS_LABEL[room.status]}</span>
                  {room.occupant && (
                    <span className="block truncate text-xs">
                      {room.occupant.checked_in ? "In house" : "Arriving"}: {room.occupant.guest_name} · out {formatStayDate(room.occupant.check_out)}
                    </span>
                  )}
                  {room.status === "out_of_order" && room.out_of_order_reason && <span className="block truncate text-xs">{room.out_of_order_reason}</span>}
                  {room.out_of_order_planned && room.out_of_order_from && (
                    <span className="mt-1 block truncate rounded bg-white/70 px-1 text-xs font-semibold text-slate-800">
                      Out of order from {formatStayDate(room.out_of_order_from)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <HousekeepingList />
      {open && <RoomStatusDrawer room={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function RoomStatusDrawer({ room, onClose }: { room: StayRoom; onClose: () => void }) {
  const queryClient = useQueryClient();
  const today = lagosToday();
  const [ooo, setOoo] = useState(false);
  const [reason, setReason] = useState("");
  const [start, setStart] = useState(today);
  const [until, setUntil] = useState(addDays(today, 1));
  const [warnings, setWarnings] = useState<string[]>([]);
  const update = useMutation({
    mutationFn: (args: RoomStatus | { status: RoomStatus; cancel: true }) => {
      const status = typeof args === "string" ? args : args.status;
      return setRoomStatus(room.id, status === "out_of_order"
        ? { status, reason: reason.trim(), start, until }
        : { status, cancel_out_of_order: typeof args !== "string" });
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["stays"] });
      if (data.warnings.length) setWarnings(data.warnings);
      else onClose();
    },
  });
  return (
    <Drawer open onClose={onClose} title={`Room ${room.name}`} description={`Now: ${ROOM_STATUS_LABEL[room.status]}`} size="max-w-md">
      {warnings.length > 0 ? (
        <div className="space-y-3">
          <ul role="status" className="space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
          <button type="button" onClick={onClose} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white">OK</button>
        </div>
      ) : !ooo ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {FLOW.map((s) => (
              <button key={s} type="button" disabled={update.isPending || s === room.status} onClick={() => update.mutate(s)}
                className={`min-h-20 rounded-2xl border-2 text-lg font-bold disabled:opacity-40 ${ROOM_STATUS_STYLE[s]}`}>
                {s === "ready" ? "Inspected / ready" : ROOM_STATUS_LABEL[s]}
              </button>
            ))}
          </div>
          {room.out_of_order_planned && room.out_of_order_from && (
            <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
              <p>
                Planned out of order from {formatStayDate(room.out_of_order_from)}
                {room.out_of_order_until ? ` until ${formatStayDate(room.out_of_order_until)}` : ""}
                {room.out_of_order_reason ? ` (${room.out_of_order_reason})` : ""}. It can be used until then.
              </p>
              <button type="button" disabled={update.isPending}
                onClick={() => update.mutate({ status: room.status === "out_of_order" ? "dirty" : room.status, cancel: true })}
                className="min-h-11 w-full rounded-lg border border-slate-400 bg-white font-semibold disabled:opacity-50">
                Cancel planned out-of-order
              </button>
            </div>
          )}
          <button type="button" onClick={() => setOoo(true)} className={`min-h-14 w-full rounded-2xl border-2 font-semibold ${ROOM_STATUS_STYLE.out_of_order}`}>
            Out of order…
          </button>
          {update.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(update.error, "Could not update the room.")}</p>}
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); update.mutate("out_of_order"); }}>
          <p className="text-sm text-brand-textMuted">The room can’t be booked on these nights. Guests already booked stay booked; you’ll be warned if they need moving.</p>
          <label className="block text-sm font-medium">What’s wrong?
            <input required value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} placeholder="e.g. AC not working"
              className="mt-1 min-h-11 w-full rounded-lg border px-3" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-sm font-medium">From
              <input type="date" required value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-2" />
            </label>
            <label className="text-sm font-medium">Back in use on
              <input type="date" required min={addDays(start, 1)} value={until} onChange={(e) => setUntil(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border px-2" />
            </label>
          </div>
          {update.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(update.error, "Could not update the room.")}</p>}
          <button type="submit" disabled={update.isPending || !reason.trim()} className="min-h-12 w-full rounded-xl bg-slate-800 font-semibold text-white disabled:opacity-50">
            {update.isPending ? "Saving…" : "Mark out of order"}
          </button>
          <button type="button" onClick={() => setOoo(false)} className="min-h-11 w-full font-semibold">Back</button>
        </form>
      )}
    </Drawer>
  );
}

function HousekeepingList() {
  const queryClient = useQueryClient();
  const tasks = useQuery({ queryKey: hotelKeys.housekeeping, queryFn: getHousekeeping });
  const done = useMutation({
    mutationFn: finishHousekeeping,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["stays"] }),
  });
  const list = tasks.data ?? [];
  return (
    <section aria-labelledby="housekeeping" className="space-y-2">
      <h2 id="housekeeping" className="text-lg font-semibold">To clean</h2>
      {tasks.isLoading ? <p className="text-sm text-brand-textMuted">Loading…</p> : list.length === 0 ? (
        <p className="rounded-xl bg-white p-4 text-sm text-brand-textMuted">Nothing to clean right now.</p>
      ) : (
        <ul className="space-y-2">
          {list.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-brand-border bg-white p-3">
              <span className="min-w-0">
                <span className="block font-semibold">{t.room_name ? `Room ${t.room_name}` : t.unit_name}</span>
                <span className="block text-sm text-brand-textMuted">{t.room_name ? `${t.unit_name} · ` : ""}after check-out</span>
              </span>
              <button type="button" disabled={done.isPending} onClick={() => done.mutate(t.id)}
                className="inline-flex min-h-12 shrink-0 items-center gap-1 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
                <CheckCircle2 aria-hidden className="h-5 w-5" /> Cleaned
              </button>
            </li>
          ))}
        </ul>
      )}
      {done.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(done.error, "Could not update. Please try again.")}</p>}
    </section>
  );
}
