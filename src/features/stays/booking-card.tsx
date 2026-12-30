"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { Drawer } from "@/components/ui/drawer";

import { cancelStayBooking, resolveOverbooking, settleCaution } from "./api";
import { BookingHotelPanel } from "./booking-hotel";
import { formatNaira, formatStayRange } from "./dates";
import type { CautionStatus, StayBooking, StayPaymentStatus, StayState } from "./types";

export const STATE_LABEL: Record<StayState, string> = {
  held: "Held (not paid)",
  awaiting_confirmation: "Transfer to confirm",
  secured: "Secured",
  expired: "Hold ended",
  cancelled: "Cancelled",
};

const STATE_STYLE: Record<StayState, string> = {
  held: "bg-amber-100 text-amber-900",
  awaiting_confirmation: "bg-sky-100 text-sky-900",
  secured: "bg-emerald-100 text-emerald-900",
  expired: "bg-slate-100 text-slate-700",
  cancelled: "bg-slate-100 text-slate-700",
};

const PAYMENT_LABEL: Record<StayPaymentStatus, string> = {
  not_invoiced: "Not invoiced yet",
  unpaid: "Invoice unpaid",
  awaiting_confirmation: "Transfer to confirm",
  deposit_paid: "Deposit paid",
  paid: "Paid in full",
};

export const CAUTION_LABEL: Record<CautionStatus, string> = {
  held: "Caution held",
  refunded: "Caution refunded",
  partly_refunded: "Caution partly refunded",
  kept: "Caution kept",
};

export function StateBadge({ state }: { state: StayState }) {
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_STYLE[state]}`}>{STATE_LABEL[state]}</span>;
}

/** One booking with its actions (cancel, settle caution, open invoice). */
export function BookingCard({ booking, canManage }: { booking: StayBooking; canManage: boolean }) {
  const queryClient = useQueryClient();
  const [settling, setSettling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const cancel = useMutation({
    mutationFn: () => cancelStayBooking(booking.id),
    onSuccess: () => {
      setConfirmCancel(false);
      void queryClient.invalidateQueries({ queryKey: ["stays"] });
    },
  });
  const resolve = useMutation({
    mutationFn: () => resolveOverbooking(booking.id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["stays"] }),
  });
  const active = booking.state === "held" || booking.state === "awaiting_confirmation" || booking.state === "secured";
  const hasCaution = Number(booking.caution_fee) > 0;
  const paid = booking.payment_status === "deposit_paid" || booking.payment_status === "paid";

  return (
    <li className="rounded-xl border border-brand-border bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{booking.guest_name || "Guest"}</p>
          <p className="text-sm text-brand-textMuted">
            {booking.unit_name} · {formatStayRange(booking.check_in, booking.check_out)} · {booking.nights} night{booking.nights === 1 ? "" : "s"} · {booking.guests} guest{booking.guests === 1 ? "" : "s"}
            {booking.units > 1 && ` · ${booking.units} rooms`}
          </p>
        </div>
        <span className="flex flex-wrap gap-1">
          {booking.overbooked && <span className="inline-flex rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">Double booking: action needed</span>}
          <StateBadge state={booking.state} />
        </span>
      </div>
      {booking.overbooked && booking.state !== "cancelled" && (
        <div role="alert" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-900">
          <p>This guest paid after their hold ended, and the nights were taken meanwhile. Free the clashing booking or block, then tap “Dates are free now”. Or cancel this booking and refund the guest. The guest gets the address only after this is sorted.</p>
          {canManage && (
            <button type="button" disabled={resolve.isPending} onClick={() => resolve.mutate()}
              className="mt-2 min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white disabled:opacity-50">
              {resolve.isPending ? "Checking…" : "Dates are free now"}
            </button>
          )}
          {resolve.isError && <p className="mt-1 font-semibold">{getApiErrorMessage(resolve.error, "Could not check the dates. Please try again.")}</p>}
        </div>
      )}
      <p className="mt-1 text-sm">
        {PAYMENT_LABEL[booking.payment_status]}
        {booking.source === "seller" && " · Logged by you"}
        {hasCaution && ` · ${booking.caution_status ? CAUTION_LABEL[booking.caution_status] : "Caution not paid yet"} (${formatNaira(booking.caution_fee)})`}
        {booking.caution_status === "partly_refunded" && booking.caution_deducted && ` · ${formatNaira(booking.caution_deducted)} kept`}
      </p>
      <BookingHotelPanel booking={booking} canManage={canManage} />
      {(booking.guest_phone || booking.guest_email) && (
        <p className="mt-1 text-sm">
          {booking.guest_phone && <a className="font-medium text-brand-jadeText underline" href={`tel:${booking.guest_phone}`}>{booking.guest_phone}</a>}
          {booking.guest_phone && booking.guest_email && " · "}
          {booking.guest_email && <a className="font-medium text-brand-jadeText underline" href={`mailto:${booking.guest_email}`}>{booking.guest_email}</a>}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {booking.invoice_id && (
          <Link href={`/dashboard/invoices/${encodeURIComponent(booking.invoice_id)}`} className="inline-flex min-h-11 items-center rounded-lg border border-brand-border px-3 text-sm font-semibold">
            Open invoice
          </Link>
        )}
        {booking.balance?.invoice_id && (
          <Link href={`/dashboard/invoices/${encodeURIComponent(booking.balance.invoice_id)}`} className="inline-flex min-h-11 items-center rounded-lg border border-brand-border px-3 text-sm font-semibold">
            Balance invoice
          </Link>
        )}
        {booking.extra_invoice_ids?.map((id, i) => (
          <Link key={id} href={`/dashboard/invoices/${encodeURIComponent(id)}`} className="inline-flex min-h-11 items-center rounded-lg border border-brand-border px-3 text-sm font-semibold">
            Extension invoice{booking.extra_invoice_ids!.length > 1 ? ` ${i + 1}` : ""}
          </Link>
        ))}
        {!booking.invoice_id && booking.state === "held" && booking.source === "store" && (
          <Link href="/dashboard/storefront/orders" className="inline-flex min-h-11 items-center rounded-lg border border-brand-border px-3 text-sm font-semibold">
            Send invoice from Orders
          </Link>
        )}
        {canManage && hasCaution && paid && booking.state !== "cancelled" && (
          <button type="button" onClick={() => setSettling(true)} className="min-h-11 rounded-lg bg-brand-evergreen px-3 text-sm font-semibold text-white">
            {booking.caution_status && booking.caution_status !== "held" ? "Change caution outcome" : "Settle caution fee"}
          </button>
        )}
        {canManage && active && !confirmCancel && (
          <button type="button" onClick={() => setConfirmCancel(true)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700">
            Cancel booking
          </button>
        )}
      </div>
      {confirmCancel && (
        <div role="alertdialog" aria-label="Cancel booking" className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-900">
          <p>This frees the dates and cancels any unpaid invoice, so the guest can no longer pay it. Money already paid is not refunded. Send it back yourself if needed.</p>
          {cancel.isError && <p role="alert" className="mt-1 font-semibold">{getApiErrorMessage(cancel.error, "Could not cancel. Please try again.")}</p>}
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={cancel.isPending} onClick={() => cancel.mutate()} className="min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white disabled:opacity-50">
              {cancel.isPending ? "Cancelling…" : "Yes, cancel booking"}
            </button>
            <button type="button" onClick={() => setConfirmCancel(false)} className="min-h-11 rounded-lg px-3 font-semibold">Keep it</button>
          </div>
        </div>
      )}
      {settling && <CautionDrawer booking={booking} onClose={() => setSettling(false)} />}
    </li>
  );
}

function CautionDrawer({ booking, onClose }: { booking: StayBooking; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Exclude<CautionStatus, "held">>("refunded");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const settle = useMutation({
    mutationFn: () => settleCaution(booking.id, status === "partly_refunded"
      ? { status, deducted_amount: amount, reason: reason.trim() }
      : { status }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["stays"] });
      onClose();
    },
  });
  const caution = Number(booking.caution_fee) || 0;
  const deducted = Number(amount);
  const partError = status !== "partly_refunded" ? null
    : !(deducted > 0 && deducted < caution) ? `Enter a deduction between ₦0 and ${formatNaira(caution)}.`
    : !reason.trim() ? "Add a reason for the deduction, e.g. a broken item." : null;
  const options: { value: Exclude<CautionStatus, "held">; label: string; help: string }[] = [
    { value: "refunded", label: "Refund it all", help: `Send ${formatNaira(caution)} back to the guest.` },
    { value: "partly_refunded", label: "Keep part of it", help: "For damage or missing items. The part you keep counts as income." },
    { value: "kept", label: "Keep it all", help: "The whole caution counts as income." },
  ];
  return (
    <Drawer open onClose={onClose} title="Settle caution fee" size="max-w-md">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!partError) settle.mutate(); }}>
        <p className="text-sm text-brand-textMuted">
          {booking.guest_name || "Guest"} · {formatStayRange(booking.check_in, booking.check_out)} · Caution {formatNaira(caution)}
        </p>
        <fieldset className="space-y-2">
          <legend className="sr-only">Outcome</legend>
          {options.map((option) => (
            <label key={option.value} className={`flex min-h-11 cursor-pointer gap-3 rounded-xl border-2 p-3 ${status === option.value ? "border-brand-jade bg-emerald-50" : "border-brand-border"}`}>
              <input type="radio" name="caution" value={option.value} checked={status === option.value} onChange={() => setStatus(option.value)} className="mt-1" />
              <span>
                <span className="block font-semibold">{option.label}</span>
                <span className="block text-sm text-brand-textMuted">{option.help}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {status === "partly_refunded" && (
          <div className="space-y-2">
            <label className="block text-sm font-medium">
              Amount you keep (₦)
              <input type="number" min="0" step="0.01" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border px-3" />
            </label>
            <label className="block text-sm font-medium">
              Reason
              <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Broken glass"
                className="mt-1 min-h-11 w-full rounded-lg border px-3" />
            </label>
            {deducted > 0 && deducted < caution && <p className="text-sm">Refund to guest: {formatNaira(caution - deducted)}</p>}
          </div>
        )}
        <p className="text-xs text-brand-textMuted">SuoOps records the outcome. Send any refund to the guest yourself by bank transfer.</p>
        {(settle.isError || (partError && amount)) && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {settle.isError ? getApiErrorMessage(settle.error, "Could not save. Please try again.") : partError}
          </p>
        )}
        <button type="submit" disabled={settle.isPending || Boolean(partError)} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
          {settle.isPending ? "Saving…" : "Save outcome"}
        </button>
      </form>
    </Drawer>
  );
}
