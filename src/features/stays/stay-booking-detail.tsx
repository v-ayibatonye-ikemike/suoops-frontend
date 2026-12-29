"use client";

import { useQuery } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { useTeamRole } from "@/features/settings/use-team-role";

import { getStayBooking, staysKeys } from "./api";
import { BookingCard } from "./booking-card";
import { formatNaira } from "./dates";

/** A single booking, opened from host alerts (e.g. "Action needed: double booking"). */
export function StayBookingDetail({ id }: { id: number }) {
  const { isAdmin } = useTeamRole();
  const booking = useQuery({ queryKey: staysKeys.booking(id), queryFn: () => getStayBooking(id), enabled: id > 0 });
  if (!(id > 0)) return <p role="alert" className="text-sm text-red-700">Booking not found.</p>;
  if (booking.isLoading) return <p className="text-sm text-brand-textMuted">Loading booking…</p>;
  if (booking.isError || !booking.data) {
    return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{getApiErrorMessage(booking.error, "Could not load this booking.")}</p>;
  }
  const b = booking.data;
  return (
    <div className="space-y-3">
      <ul><BookingCard booking={b} canManage={isAdmin} /></ul>
      {(b.nights_total || b.cleaning_fee || b.caution_fee) && (
        <dl className="space-y-1 rounded-xl border border-brand-border bg-white p-3 text-sm">
          {b.nights_total && <div className="flex justify-between gap-3"><dt>{b.nights} night{b.nights === 1 ? "" : "s"}</dt><dd>{formatNaira(b.nights_total)}</dd></div>}
          {Number(b.cleaning_fee) > 0 && <div className="flex justify-between gap-3"><dt>Cleaning fee</dt><dd>{formatNaira(b.cleaning_fee)}</dd></div>}
          {Number(b.caution_fee) > 0 && <div className="flex justify-between gap-3"><dt>Caution fee (refundable)</dt><dd>{formatNaira(b.caution_fee)}</dd></div>}
          {b.caution_reason && <p className="pt-1 text-brand-textMuted">Deduction reason: {b.caution_reason}</p>}
        </dl>
      )}
    </div>
  );
}
