"use client";

import { useEffect, useRef, useState } from "react";

import { getConfig } from "@/lib/config";
import { formatNaira, formatStayRange } from "@/features/stays/dates";
import { uploadGuestId } from "@/features/stays/guest-id-upload";
import type { BalanceStatus, CautionStatus, IdCheck, TrackingStay } from "@/features/stays/types";

const ID_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
const MAX_ID_BYTES = 5 * 1024 * 1024;

const BALANCE_TEXT: Record<BalanceStatus, string> = {
  deposit_unpaid: "Pay the deposit to secure your dates.",
  not_sent: "Deposit paid. Your balance invoice is on its way.",
  due: "Deposit paid. Please pay the balance before you arrive.",
  overdue: "The balance is overdue. Please pay it now or contact the host.",
  paid: "Paid in full. Thank you!",
  waived: "Deposit paid. The host has waived the balance, so there is nothing more to pay.",
};

const formatDue = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  }).format(new Date(iso));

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
export function StayStatus({ stay, payUrl, hostContact, token }: { stay: TrackingStay; payUrl: string | null; hostContact: string | null; token?: string }) {
  const [idCheck, setIdCheck] = useState<IdCheck | null>(stay.id_check ?? null);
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
      {stay.balance && stay.state !== "cancelled" && (
        <p role="status" className={`mt-3 rounded-lg p-3 ${stay.balance.status === "overdue" ? "bg-red-50 text-red-900" : ["paid", "waived"].includes(stay.balance.status) ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
          {BALANCE_TEXT[stay.balance.status]}
          {!["paid", "waived"].includes(stay.balance.status) && Number(stay.balance.amount) > 0 && ` Balance: ${formatNaira(stay.balance.amount)}`}
          {!["paid", "waived"].includes(stay.balance.status) && stay.balance.due_at && `, due by ${formatDue(stay.balance.due_at)}`}
          {!["paid", "waived"].includes(stay.balance.status) && "."}
        </p>
      )}
      {secured && idCheck && idCheck.status !== "approved" && token && (
        <GuestIdUpload token={token} idCheck={idCheck} onUploaded={setIdCheck} />
      )}
      {secured && (
        <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-emerald-900">
          <p className="font-semibold">Your dates are secured.</p>
          {!stay.address && idCheck && idCheck.status !== "approved" && (
            <p className="mt-1">You’ll get the address and check-in details once the host has checked your ID.</p>
          )}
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

/** Upload an ID so the host can release the address. Only this booking's private link can upload. */
function GuestIdUpload({ token, idCheck, onUploaded }: { token: string; idCheck: IdCheck; onUploaded: (c: IdCheck) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!ID_ACCEPT.split(",").includes(file.type)) return setError("Upload a photo (JPG, PNG or WebP) or a PDF.");
    if (file.size > MAX_ID_BYTES) return setError("That file is over 5 MB. Take a smaller photo and try again.");
    setBusy(true);
    try {
      onUploaded(await uploadGuestId(getConfig().apiBaseUrl, token, file));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload your ID. Please try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const submitted = idCheck.status === "submitted";
  return (
    <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-950">
      <p className="font-semibold">
        {submitted ? "ID received. The host is checking it." : "The host needs to see your ID before check-in"}
      </p>
      {idCheck.status === "rejected" && idCheck.note && <p className="mt-1">The host said: {idCheck.note}</p>}
      {!submitted && (
        <p className="mt-1">Upload a clear photo of your NIN slip, passport, driver’s licence or voter’s card. Only the host can see it.</p>
      )}
      <label className="mt-2 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-sky-800 px-4 font-semibold text-white">
        {busy ? "Uploading…" : submitted ? "Upload a different ID" : "Upload my ID"}
        <input ref={input} type="file" accept={ID_ACCEPT} className="sr-only" disabled={busy}
          onChange={(e) => void onFile(e.target.files?.[0])} />
      </label>
      <p className="mt-1 text-xs">JPG, PNG, WebP or PDF, up to 5 MB.</p>
      {error && <p role="alert" className="mt-2 font-semibold text-red-800">{error}</p>}
    </div>
  );
}
