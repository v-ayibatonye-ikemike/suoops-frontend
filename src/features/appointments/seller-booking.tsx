"use client";

import { useCallback, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { getSellerSlots, lagosStart, sellerReschedule, type SellerAppointment } from "@/api/appointments";
import { activeOrdersKey } from "@/api/storefront-requests";
import { SlotPicker } from "./slot-picker";

const BADGE: Record<SellerAppointment["confirmation"], { label: string; className: string }> = {
  confirmed: { label: "Customer confirmed", className: "bg-emerald-100 text-emerald-900" },
  no_reply: { label: "No reply yet — call them", className: "bg-amber-100 text-amber-900" },
  cancelled: { label: "Cancelled by customer", className: "bg-rose-100 text-rose-900" },
  no_show: { label: "No-show", className: "bg-rose-100 text-rose-900" },
  not_sent: { label: "Reminder not sent yet", className: "bg-slate-100 text-slate-700" },
};

/** Whether the customer confirmed a time-slot booking after the reminder. */
export function ConfirmationBadge({ appointment }: { appointment: SellerAppointment }) {
  const badge = BADGE[appointment.confirmation];
  if (!badge) return null;
  const label = appointment.confirmation === "cancelled" && !appointment.cancelled_by_customer ? "Cancelled" : badge.label;
  return <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${badge.className}`}>
    {label}{appointment.reschedule_count > 0 ? ` · moved ${appointment.reschedule_count}×` : ""}
  </span>;
}

/** Move a booking after talking to the customer; they are told and asked to confirm the new time. */
export function SellerReschedule({ requestId }: { requestId: number }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const move = useMutation({
    mutationFn: ({ date, time }: { date: string; time: string }) => sellerReschedule(requestId, lagosStart(date, time)),
    onSuccess: () => setOpen(false),
    onSettled: () => client.invalidateQueries({ queryKey: activeOrdersKey }),
  });
  const loadSlots = useCallback(async (date: string) => (await getSellerSlots(requestId, date)).slots, [requestId]);
  if (!open) {
    return <button type="button" className="min-h-11 underline" onClick={() => setOpen(true)}>Change booking time</button>;
  }
  const detail = (move.error as { response?: { data?: { detail?: unknown } } } | null)?.response?.data?.detail;
  return <div className="w-full space-y-2 rounded-lg border p-3">
    <p className="font-semibold">Move this booking</p>
    <p className="text-slate-600">We&apos;ll tell the customer the new time and ask them to confirm.</p>
    {move.isError && <p role="alert" className="text-rose-800">{typeof detail === "string" ? detail : "Could not move this booking. Try another time."}</p>}
    <SlotPicker loadSlots={loadSlots} busy={move.isPending} onPick={(date, time) => move.mutate({ date, time })} />
    <button type="button" className="min-h-11 underline" onClick={() => setOpen(false)}>Close</button>
  </div>;
}
