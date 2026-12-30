"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { opsError, saveOpsSettings } from "./api";
import type { OpsSettings } from "./types";

export function BoardSettings({ settings }: { settings: OpsSettings }) {
  const queryClient = useQueryClient();
  const [days, setDays] = useState(String(settings.at_risk_days));
  const [digest, setDigest] = useState(settings.digest_enabled);
  const [code, setCode] = useState(settings.delivery_code_default);
  const [message, setMessage] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: () => saveOpsSettings({ at_risk_days: Number(days), digest_enabled: digest, delivery_code_default: code }),
    onSuccess: () => {
      setMessage("Saved.");
      void queryClient.invalidateQueries({ queryKey: ["ops-board"] });
    },
    onError: (err) => setMessage(opsError(err, "Couldn't save. Try again.")),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(null);
    save.mutate();
  };
  return <details className="rounded-2xl border border-slate-200 bg-white p-4">
    <summary className="min-h-10 cursor-pointer font-semibold">Board settings</summary>
    <form onSubmit={submit} className="mt-3 space-y-4 text-sm">
      <label className="block">
        Warn me when a job hasn&apos;t started and is due within
        <span className="mt-1 flex items-center gap-2">
          <input type="number" min={0} max={14} required value={days} onChange={event => setDays(event.target.value)}
            className="min-h-11 w-20 rounded-xl border border-slate-300 px-3" /> days
        </span>
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={digest} onChange={event => setDigest(event.target.checked)} className="h-5 w-5" />
        Send me a 7am list of overdue jobs and jobs due today
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" checked={code} onChange={event => setCode(event.target.checked)} className="h-5 w-5" />
        Ask for a delivery code by default when I set cash on delivery
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={save.isPending}
          className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">Save settings</button>
        {message && <p role="status">{message}</p>}
      </div>
    </form>
  </details>;
}
