"use client";

import { useState } from "react";

import { getConfig } from "@/lib/config";
import { decidePublicQuote } from "@/features/jobs/api";

export function QuoteDecision({ token }: { token: string }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "decline" | null>(null);
  const [result, setResult] = useState<"approved" | "declined" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = async (decision: "approve" | "decline") => {
    setBusy(decision);
    setError(null);
    try {
      const quote = await decidePublicQuote(getConfig().apiBaseUrl, token, decision, note);
      setResult(quote.status === "declined" ? "declined" : "approved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your answer. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  if (result) {
    return (
      <p role="status" className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
        {result === "approved" ? "Thank you — you approved this quote. The business has been told and can start work." : "You declined this quote. The business has been told."}
      </p>
    );
  }
  return (
    <section aria-label="Your answer" className="mt-6 space-y-3">
      <label className="block text-sm">
        <span className="font-semibold">Message to the business</span> <span className="text-slate-500">(optional)</span>
        <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
      </label>
      <button type="button" disabled={busy !== null} onClick={() => void decide("approve")}
        className="min-h-12 w-full rounded-lg bg-emerald-700 px-4 font-semibold text-white disabled:opacity-60">
        {busy === "approve" ? "Saving…" : "Approve quote"}
      </button>
      <button type="button" disabled={busy !== null} onClick={() => void decide("decline")}
        className="min-h-12 w-full rounded-lg border border-slate-300 px-4 font-semibold disabled:opacity-60">
        {busy === "decline" ? "Saving…" : "Decline"}
      </button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
