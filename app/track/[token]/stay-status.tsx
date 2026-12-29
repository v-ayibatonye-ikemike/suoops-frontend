"use client";

import { useEffect, useState } from "react";

import { formatNaira, formatStayRange } from "@/features/stays/dates";
import type { CautionStatus, TrackingStay } from "@/features/stays/types";

const CAUTION_TEXT: Record<CautionStatus, string> = {
  held: "held by the host, refundable after check-out",
  refunded: "refunded",
  partly_refunded: "partly refunded",
  kept: "kept by the host",
};

function useCountdown(until: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, [until]);
  if (!until) return null;
  return Math.max(0, Math.ceil((new Date(until).getTime() - now) / 60_000));
}

const minutesText = (m: number) => {
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return h ? `${h} hr${rest ? ` ${rest} min` : ""}` : `${rest} min`;
};

/** Guest-facing stay status on the order tracking page. */
export function StayStatus({ stay, payUrl, hostContact }: { stay: TrackingStay; payUrl: string | null; hostContact: string | null }) {
  const minutesLeft = useCountdown(stay.state === "held" ? stay.hold_expires_at : null);
  const holdOver = stay.state === "expired" || (stay.state === "held" && minutesLeft === 0);
  const overbooked = stay.state === "secured" && stay.overbooked;
  const secured = stay.state === "secured" && !stay.overbooked;

  return (
    <section aria-labelledby="stay" className="mt-6 rounded-2xl border p-5 text-sm">
      <h2 id="stay" className="text-base font-semibold">Your stay</h2>
      <p className="mt-1 break-words">{stay.unit_name}</p>
      <p className="mt-1 text-slate-600">
        {formatStayRange(stay.check_in, stay.check_out)} · {stay.nights} night{stay.nights === 1 ? "" : "s"} · {stay.guests} guest{stay.guests === 1 ? "" : "s"}
        {stay.units > 1 && ` · ${stay.units} rooms`}
      </p>
      {(stay.check_in_time || stay.check_out_time) && (
        <p className="mt-1 text-slate-600">
          {stay.check_in_time && `Check-in from ${stay.check_in_time}`}{stay.check_in_time && stay.check_out_time && " · "}
          {stay.check_out_time && `Check-out by ${stay.check_out_time}`}
        </p>
      )}

      {stay.state === "held" && !holdOver && (
        <div role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-900">
          <p className="font-semibold">Your dates are held{minutesLeft !== null ? ` for ${minutesText(minutesLeft)} more` : ""}.</p>
          <p className="mt-1">{payUrl ? "Pay to secure your dates." : "The host will send your invoice. Pay it to secure your dates."}</p>
        </div>
      )}
      {holdOver && (
        <p role="status" className="mt-3 rounded-lg bg-slate-100 p-3 text-slate-800">
          Your hold ended. The dates may be taken. Contact the host or book again.
        </p>
      )}
      {stay.state === "awaiting_confirmation" && (
        <p role="status" className="mt-3 rounded-lg bg-sky-50 p-3 text-sky-900">
          Thanks. The host is checking your transfer. Your dates stay held until they confirm it.
        </p>
      )}
      {overbooked && (
        <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-900">
          Payment received. The host is confirming your dates and will contact you shortly.
          {hostContact ? " You can also message them below." : ""}
        </p>
      )}
      {stay.state === "cancelled" && (
        <p role="status" className="mt-3 rounded-lg bg-slate-100 p-3 text-slate-800">
          This booking was cancelled by the host. Please don’t send any payment. If you already paid, contact the host.
        </p>
      )}
      {secured && (
        <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-emerald-900">
          <p className="font-semibold">Your dates are secured.</p>
          {stay.address && <p className="mt-2 whitespace-pre-line break-words"><span className="font-medium">Address:</span> {stay.address}</p>}
          {stay.directions && <p className="mt-1 whitespace-pre-line break-words"><span className="font-medium">Directions:</span> {stay.directions}</p>}
        </div>
      )}

      {stay.house_rules && (
        <div className="mt-3">
          <p className="font-medium">House rules</p>
          <p className="whitespace-pre-line break-words text-slate-600">{stay.house_rules}</p>
        </div>
      )}
      {Number(stay.caution_fee) > 0 && (
        <p className="mt-3 text-slate-600">
          Caution fee {formatNaira(stay.caution_fee)}: {stay.caution_status ? CAUTION_TEXT[stay.caution_status] : "refundable after check-out"}.
        </p>
      )}
    </section>
  );
}
