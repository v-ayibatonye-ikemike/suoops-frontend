"use client";

import { useCallback, useState } from "react";

import {
  cancelAppointment, confirmAppointment, getAppointmentSlots, lagosStart, rescheduleAppointment, stopRebookReminders,
  type CustomerAppointment,
} from "@/api/appointments";
import { SlotPicker } from "@/features/appointments/slot-picker";

const when = (iso: string) => new Date(iso).toLocaleString("en-NG", {
  weekday: "long", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lagos",
});

const STATUS: Record<string, string> = {
  confirmed: "You confirmed this booking.",
  cancelled: "This booking is cancelled.",
  no_show: "This booking was marked as missed.",
};

/** Confirm, reschedule or cancel a time-slot booking from the customer's tracking link. */
export function AppointmentPanel({ token, initial, storeName }: {
  token: string;
  initial: CustomerAppointment;
  storeName: string;
}) {
  const [appointment, setAppointment] = useState(initial);
  const [mode, setMode] = useState<"idle" | "reschedule" | "cancel">("idle");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const { policy } = appointment;

  const run = async (action: () => ReturnType<typeof confirmAppointment>, done: string) => {
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if (result.appointment) setAppointment(result.appointment);
      setNotice(done);
      setMode("idle");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const loadSlots = useCallback(
    async (date: string) => (await getAppointmentSlots(token, date)).slots,
    [token],
  );

  return <section aria-labelledby="booking-title" className="mt-6 space-y-3 rounded-2xl border p-5 text-sm">
    <h2 id="booking-title" className="text-lg font-bold">Your booking</h2>
    <p className="text-base font-semibold">{when(appointment.starts_at)}
      {appointment.duration_minutes ? <span className="font-normal text-slate-600"> · {appointment.duration_minutes} min</span> : null}
    </p>
    {appointment.status && STATUS[appointment.status] && <p>{STATUS[appointment.status]}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-emerald-900">{notice}</p>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}

    {mode === "idle" && <div className="flex flex-col gap-2">
      {appointment.can_confirm && <button type="button" disabled={busy}
        onClick={() => void run(() => confirmAppointment(token), `Thanks! ${storeName} knows you're coming.`)}
        className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white disabled:opacity-50">
        Confirm I&apos;m coming
      </button>}
      {appointment.can_reschedule && <button type="button" onClick={() => setMode("reschedule")}
        className="min-h-11 rounded-lg border border-slate-300 px-4 font-semibold">Change time</button>}
      {appointment.can_cancel && <button type="button" onClick={() => setMode("cancel")}
        className="min-h-11 rounded-lg border border-rose-300 px-4 font-semibold text-rose-800">Cancel booking</button>}
      {!appointment.can_reschedule && appointment.reschedule_blocked_reason && appointment.status !== "cancelled" && (
        <p className="text-slate-600">{appointment.reschedule_blocked_reason}</p>
      )}
    </div>}

    {mode === "reschedule" && <div className="space-y-3">
      <p className="text-slate-600">
        Pick a new time. {appointment.reschedules_left === 1 ? "You can change it once." : `You can change it ${appointment.reschedules_left} more times.`}
        {" "}Any deposit you paid moves to the new time.
      </p>
      <SlotPicker loadSlots={loadSlots} busy={busy}
        onPick={(date, time) => void run(() => rescheduleAppointment(token, lagosStart(date, time)), "Done! Your new time is saved and the business has been told.")} />
      <button type="button" className="min-h-11 underline" onClick={() => setMode("idle")}>Keep my current time</button>
    </div>}

    {mode === "cancel" && <div className="space-y-3 rounded-lg bg-rose-50 p-3">
      <p className="font-semibold">Cancel this booking?</p>
      {policy.cancellation_policy && <p className="whitespace-pre-line">{policy.cancellation_policy}</p>}
      <p>{policy.deposit_kept_on_cancel
        ? "If you paid a deposit, the business keeps it."
        : "If you paid a deposit, the business will refund it."}</p>
      <div className="flex flex-col gap-2">
        <button type="button" disabled={busy}
          onClick={() => void run(() => cancelAppointment(token), "Your booking is cancelled. The business has been told.")}
          className="min-h-11 rounded-lg bg-rose-700 px-4 font-semibold text-white disabled:opacity-50">
          {busy ? "Cancelling…" : "Yes, cancel"}
        </button>
        <button type="button" className="min-h-11 underline" onClick={() => setMode("idle")}>No, keep my booking</button>
      </div>
    </div>}

    <details className="text-slate-600">
      <summary className="min-h-11 cursor-pointer content-center font-medium">Booking terms</summary>
      <p>{policy.summary}</p>
      {policy.cancellation_policy && <p className="mt-2 whitespace-pre-line">{policy.cancellation_policy}</p>}
    </details>
  </section>;
}

/** Shown from the "stop these reminders" link in a rebooking nudge. */
export function RebookOptOut({ token, alreadyOff }: { token: string; alreadyOff: boolean }) {
  const [off, setOff] = useState(alreadyOff);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (off) return <p role="status" className="mt-6 rounded-2xl bg-slate-100 p-4 text-sm">You won&apos;t get rebooking reminders from this business again.</p>;
  return <section aria-label="Rebooking reminders" className="mt-6 space-y-2 rounded-2xl border p-4 text-sm">
    <p>Don&apos;t want &ldquo;time to rebook?&rdquo; reminders from this business?</p>
    {error && <p role="alert" className="text-rose-800">{error}</p>}
    <button type="button" disabled={busy} className="min-h-11 rounded-lg border border-slate-300 px-4 font-semibold disabled:opacity-50"
      onClick={async () => {
        setBusy(true);
        try {
          await stopRebookReminders(token);
          setOff(true);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not save. Please try again.");
        } finally {
          setBusy(false);
        }
      }}>
      Stop rebooking reminders
    </button>
  </section>;
}
