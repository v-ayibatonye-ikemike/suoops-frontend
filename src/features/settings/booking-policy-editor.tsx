"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { updateStorefront, type StorefrontStatus } from "@/api/payments-storefront";

type Form = {
  appt_reminders_enabled: boolean;
  reschedule_cutoff_hours: number;
  max_reschedules: number;
  cancellation_policy: string;
  cancel_keeps_deposit: boolean;
};

const toForm = (saved?: StorefrontStatus | null): Form => ({
  appt_reminders_enabled: saved?.appt_reminders_enabled ?? true,
  reschedule_cutoff_hours: saved?.reschedule_cutoff_hours ?? 24,
  max_reschedules: saved?.max_reschedules ?? 1,
  cancellation_policy: saved?.cancellation_policy ?? "",
  cancel_keeps_deposit: saved?.cancel_keeps_deposit ?? true,
});

const clamp = (value: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(value) || 0)));

const field = "mt-1 rounded-md border border-brand-border bg-white px-2 py-1 text-xs text-brand-text";

/** Reminders, self-service changes and the cancellation policy for time-slot bookings. */
export function BookingPolicyEditor({ saved }: { saved?: StorefrontStatus | null }) {
  const queryClient = useQueryClient();
  const savedKey = JSON.stringify(toForm(saved));
  const [form, setForm] = useState<Form>(() => toForm(saved));
  useEffect(() => { setForm(JSON.parse(savedKey) as Form); }, [savedKey]);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm(previous => ({ ...previous, [key]: value }));

  const save = useMutation({
    mutationFn: () => updateStorefront({ ...form, cancellation_policy: form.cancellation_policy.trim() }),
    onSuccess: () => {
      toast.success("Booking settings saved.");
      queryClient.invalidateQueries({ queryKey: ["storefrontStatus"] });
    },
    onError: () => toast.error("Could not save your booking settings. Try again."),
  });

  return <fieldset className="mt-4 space-y-3 rounded-lg border border-brand-border p-3 text-xs text-brand-textMuted">
    <legend className="px-1 text-xs font-semibold text-brand-text">Booking reminders and changes</legend>
    <label className="flex items-start gap-2">
      <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.appt_reminders_enabled}
        onChange={event => set("appt_reminders_enabled", event.target.checked)} />
      <span>
        <span className="font-medium text-brand-text">Remind customers before their booking</span>
        <span className="block">The evening before and about 2 hours before, with buttons to confirm, change or cancel. You&apos;ll get a heads-up if someone hasn&apos;t replied.</span>
      </span>
    </label>
    <div className="flex flex-wrap gap-4">
      <label className="block font-medium">
        Customers can change their time
        <select className={`${field} block`} value={form.max_reschedules}
          onChange={event => set("max_reschedules", clamp(event.target.value, 0, 5))}>
          <option value={0}>Not online (they contact you)</option>
          <option value={1}>Once</option>
          {[2, 3, 4, 5].map(times => <option key={times} value={times}>Up to {times} times</option>)}
        </select>
      </label>
      {form.max_reschedules > 0 && <label className="block font-medium">
        Up to (hours before)
        <input type="number" min={0} max={168} className={`${field} block w-24`} value={form.reschedule_cutoff_hours}
          onChange={event => set("reschedule_cutoff_hours", clamp(event.target.value, 0, 168))} />
      </label>}
    </div>
    <label className="block font-medium">
      Cancellation policy (customers see this before they book)
      <textarea rows={3} maxLength={500} className={`${field} block w-full`} value={form.cancellation_policy}
        placeholder="e.g. Please cancel at least 24 hours before. Late cancellations lose the deposit."
        onChange={event => set("cancellation_policy", event.target.value)} />
    </label>
    <label className="flex items-start gap-2">
      <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.cancel_keeps_deposit}
        onChange={event => set("cancel_keeps_deposit", event.target.checked)} />
      <span className="font-medium text-brand-text">I keep the deposit if a customer cancels
        <span className="block font-normal text-brand-textMuted">Unticked means you refund it yourself. Customers see this upfront.</span>
      </span>
    </label>
    <button type="button" onClick={() => save.mutate()} disabled={save.isPending}
      className="min-h-11 w-full rounded-xl border border-brand-evergreen px-4 font-semibold text-brand-evergreen disabled:opacity-60">
      {save.isPending ? "Saving…" : "Save booking settings"}
    </button>
  </fieldset>;
}
