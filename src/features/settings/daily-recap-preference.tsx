"use client";

import { useId } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { apiClient } from "@/api/client";
import { getApiErrorMessage } from "@/api/errors";

type EmailPreferences = { daily_recap_enabled: boolean; email_available: boolean; can_edit: boolean };

const ENDPOINT = "/users/me/email-preferences";

export function DailyRecapPreference() {
  const scope = useId();
  const queryKey = ["email-preferences", scope];
  const queryClient = useQueryClient();
  const preferences = useQuery({
    queryKey,
    queryFn: async () => (await apiClient.get<EmailPreferences>(ENDPOINT)).data,
    retry: false,
  });
  const save = useMutation({
    mutationFn: async (enabled: boolean) =>
      (await apiClient.patch<EmailPreferences>(ENDPOINT, { daily_recap_enabled: enabled })).data,
    onSuccess: (result) => {
      queryClient.setQueryData<EmailPreferences>(queryKey, result);
      toast.success(result.daily_recap_enabled ? "Evening recap turned on." : "Evening recap turned off.");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not save your recap preference.")),
  });
  const data = preferences.data;

  return (
    <section className="rounded-xl border border-brand-border p-4" aria-labelledby={`${scope}-title`}>
      <h3 id={`${scope}-title`} className="text-sm font-semibold text-brand-text">Evening recap</h3>
      <p className="mt-1 text-xs leading-relaxed text-brand-textMuted">
        A short email at 7pm with money in, what you spent, and anything that needs you (overdue invoices,
        new orders, tomorrow&apos;s bookings). Only sent on days something happened, plus a Monday catch-up
        if you had no recap that week. Invoices, receipts and payment alerts are not affected.
      </p>
      {preferences.isError ? (
        <div className="mt-3 text-sm">
          <p role="alert" className="text-red-700">Could not load your recap preference.</p>
          <button type="button" disabled={preferences.isFetching} className="underline" onClick={() => void preferences.refetch()}>
            Retry recap
          </button>
        </div>
      ) : data ? (
        <>
          <label className="mt-3 flex items-center gap-3 text-sm text-brand-text">
            <input
              type="checkbox"
              checked={data.daily_recap_enabled}
              disabled={save.isPending || !data.can_edit}
              onChange={(event) => save.mutate(event.target.checked)}
              className="h-5 w-5 accent-brand-jade"
            />
            Send me the evening business recap
          </label>
          {!data.can_edit && (
            <p className="mt-2 text-xs text-brand-textMuted">Only the business owner can change this.</p>
          )}
          {data.can_edit && !data.email_available && (
            <p className="mt-2 text-xs text-brand-textMuted">
              Add an email to your profile to get it by email. Without one, we send it on WhatsApp when we can.
            </p>
          )}
        </>
      ) : (
        <p className="mt-3 text-sm text-brand-textMuted">Loading recap preference...</p>
      )}
    </section>
  );
}
