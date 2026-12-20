"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMeasurements, measurementsKey, saveMeasurements, type MeasurementEntry } from "@/api/storefront-requests";

/** A business's private measurements or notes for this buyer, reused on their future orders. */
export function Measurements({ requestId }: { requestId: number }) {
  const [open, setOpen] = useState(false);
  return <details className="text-sm" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="min-h-11 cursor-pointer content-center font-medium underline">Measurements &amp; notes</summary>
    {open && <MeasurementEditor requestId={requestId} />}
  </details>;
}

function MeasurementEditor({ requestId }: { requestId: number }) {
  const client = useQueryClient();
  const saved = useQuery({ queryKey: measurementsKey(requestId), queryFn: () => getMeasurements(requestId), retry: false });
  const [rows, setRows] = useState<MeasurementEntry[]>([]);
  useEffect(() => { if (saved.data) setRows(saved.data.entries); }, [saved.data]);
  const save = useMutation({
    mutationFn: (entries: MeasurementEntry[]) => saveMeasurements(requestId, entries),
    onSuccess: () => client.invalidateQueries({ queryKey: ["storefront-measurements"] }),
  });
  if (saved.isLoading) return <p role="status">Loading…</p>;
  if (saved.isError) return <p role="alert">Could not load measurements. <button className="underline" onClick={() => void saved.refetch()}>Retry</button></p>;
  const cleaned = rows.map(row => ({ name: row.name.trim(), value: row.value.trim() })).filter(row => row.name && row.value);
  return <div className="mt-2 space-y-2">
    <p className="text-brand-textMuted">Saved for this buyer&apos;s phone or email and shown on their future orders. Only your business sees them.</p>
    {rows.map((row, index) => <div key={index} className="flex gap-2">
      <input aria-label={`Measurement ${index + 1} name`} placeholder="e.g. Chest" maxLength={40} value={row.name}
        onChange={event => setRows(rows.map((item, i) => i === index ? { ...item, name: event.target.value } : item))}
        className="min-h-11 w-2/5 rounded-lg border px-2" />
      <input aria-label={`Measurement ${index + 1} value`} placeholder="e.g. 40 in" maxLength={60} value={row.value}
        onChange={event => setRows(rows.map((item, i) => i === index ? { ...item, value: event.target.value } : item))}
        className="min-h-11 flex-1 rounded-lg border px-2" />
      <button type="button" aria-label={`Remove measurement ${index + 1}`} className="min-h-11 px-2 underline"
        onClick={() => setRows(rows.filter((_, i) => i !== index))}>Remove</button>
    </div>)}
    <div className="flex flex-wrap gap-3">
      {rows.length < 30 && <button type="button" className="min-h-11 underline" onClick={() => setRows([...rows, { name: "", value: "" }])}>Add measurement</button>}
      <button type="button" disabled={save.isPending} onClick={() => save.mutate(cleaned)}
        className="min-h-11 rounded-lg border px-3 font-medium disabled:opacity-50">Save</button>
    </div>
    {save.isSuccess && <p role="status">Saved.</p>}
    {save.isError && <p role="alert">Could not save. Check each name and value, then try again.</p>}
  </div>;
}
