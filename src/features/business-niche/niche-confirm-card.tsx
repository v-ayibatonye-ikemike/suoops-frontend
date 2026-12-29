"use client";

import { useState } from "react";
import { X } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { dismiss, isDismissed } from "@/lib/dismissals";

import { useBusinessNiche, useSetBusinessNiche } from "./api";
import { NichePicker } from "./niche-picker";
import { getNiche } from "./niches";

const DISMISS_KEY = "business-niche-confirm";

/**
 * One-time, dismissible card on the dashboard home for businesses that have
 * not confirmed their niche. Pre-filled with the server's suggestion.
 */
export function NicheConfirmCard({ enabled = true }: { enabled?: boolean }) {
  const niche = useBusinessNiche(enabled);
  const save = useSetBusinessNiche();
  const { completed } = useNextStep();
  const [hidden, setHidden] = useState(() => isDismissed(DISMISS_KEY, 3650));
  const [changing, setChanging] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  if (!enabled || hidden || !niche.data) return null;
  if (niche.data.business_niche_confirmed && !saved) return null;

  const suggestion = getNiche(niche.data.suggested_niche);
  const close = () => {
    dismiss(DISMISS_KEY);
    setHidden(true);
  };
  const confirm = (key: string) => {
    save.mutate(key, {
      onSuccess: () => {
        dismiss(DISMISS_KEY);
        setSaved(key);
        completed("business_niche_saved", { niche: key });
      },
    });
  };

  if (saved) {
    return (
      <section role="status" className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        <p>Saved. SuoOps will suggest tools for {getNiche(saved)?.label.toLowerCase() ?? "your business"}. You can change this in Settings.</p>
        <button type="button" onClick={() => setHidden(true)} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </section>
    );
  }

  const showPicker = changing || !suggestion;
  return (
    <section aria-labelledby="niche-confirm-title" className="rounded-xl border border-brand-border bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="niche-confirm-title" className="text-base font-semibold text-brand-text">
            {suggestion && !changing ? <>Is this a <span className="text-brand-jadeText">{suggestion.label.toLowerCase()}</span> business?</> : "What kind of business do you run?"}
          </h2>
          <p className="mt-1 text-sm text-brand-textMuted">
            {suggestion && !changing ? suggestion.description : "We use this to show the right tools and suggestions."}
          </p>
        </div>
        <button type="button" onClick={close} aria-label="Not now" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-brand-textMuted hover:bg-brand-background">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>

      {save.isError && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {getApiErrorMessage(save.error, "Could not save your business type. Please try again.")}
        </p>
      )}

      {showPicker ? (
        <div className="mt-4 space-y-3">
          <NichePicker value={choice ?? suggestion?.key ?? null} onChange={setChoice} suggested={suggestion?.key} disabled={save.isPending} />
          <button
            type="button"
            disabled={save.isPending || !(choice ?? suggestion?.key)}
            onClick={() => confirm((choice ?? suggestion?.key) as string)}
            className="min-h-11 w-full rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white disabled:opacity-50 sm:w-auto"
          >
            {save.isPending ? "Saving…" : "Save business type"}
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => confirm(suggestion.key)}
            className="min-h-11 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {save.isPending ? "Saving…" : "Yes, that's right"}
          </button>
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => setChanging(true)}
            className="min-h-11 rounded-xl border border-brand-border px-4 text-sm font-semibold text-brand-jadeText"
          >
            No, change it
          </button>
        </div>
      )}
    </section>
  );
}
