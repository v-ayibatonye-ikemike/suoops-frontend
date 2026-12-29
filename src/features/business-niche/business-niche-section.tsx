"use client";

import { useState } from "react";

import { getApiErrorMessage } from "@/api/errors";
import { useNextStep } from "@/features/next-steps/next-step-provider";

import { useBusinessNiche, useSetBusinessNiche } from "./api";
import { NichePicker } from "./niche-picker";
import { getNiche } from "./niches";

/** Settings → Business profile: view and change the business type. */
export function BusinessNicheSection() {
  const niche = useBusinessNiche();
  const save = useSetBusinessNiche();
  const { completed } = useNextStep();
  const [choice, setChoice] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState(false);

  const current = niche.data?.business_niche ?? null;
  const value = choice ?? current ?? niche.data?.suggested_niche ?? null;
  const dirty = Boolean(value) && (value !== current || !niche.data?.business_niche_confirmed);

  return (
    <section id="business-type" aria-labelledby="business-type-title" className="py-5">
      <h3 id="business-type-title" className="font-semibold">Business type</h3>
      <p className="mt-1 text-sm text-brand-textMuted">
        {current
          ? `Currently: ${getNiche(current)?.label ?? current}. This sets your store button wording, the default item type and the tips you see.`
          : "Choose what you do. This sets your store button wording, the default item type and the tips you see."}
      </p>
      {niche.isLoading && <p role="status" className="mt-3 text-sm">Loading…</p>}
      {niche.isError && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          Could not load your business type.{" "}
          <button type="button" className="min-h-11 font-semibold underline" onClick={() => void niche.refetch()}>Retry</button>
        </p>
      )}
      {niche.data && (
        <div className="mt-4 space-y-3">
          <NichePicker
            value={value}
            onChange={(key) => { setChoice(key); setSavedMessage(false); }}
            suggested={niche.data.business_niche_confirmed ? null : niche.data.suggested_niche}
            disabled={save.isPending}
          />
          {save.isError && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
              {getApiErrorMessage(save.error, "Could not save your business type. Please try again.")}
            </p>
          )}
          {savedMessage && !dirty && <p role="status" className="text-sm text-emerald-800">Business type saved.</p>}
          <button
            type="button"
            disabled={!dirty || save.isPending}
            onClick={() => value && save.mutate(value, { onSuccess: () => { setChoice(null); setSavedMessage(true); completed("business_niche_saved", { niche: value }); } })}
            className="min-h-11 rounded-xl bg-brand-evergreen px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {save.isPending ? "Saving…" : "Save business type"}
          </button>
        </div>
      )}
    </section>
  );
}
