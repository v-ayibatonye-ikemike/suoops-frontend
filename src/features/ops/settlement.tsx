"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { formatNaira } from "@/features/stays/dates";
import { useTeamRole } from "@/features/settings/use-team-role";

import { deleteHandover, getSettlement, opsError, recordHandover } from "./api";
import { FLAG_LABEL, lagosToday } from "./labels";
import type { RiderSettlement } from "./types";

export function SettlementView() {
  const { isAdmin } = useTeamRole();
  const today = lagosToday();
  const [date, setDate] = useState(today);
  const query = useQuery({ queryKey: ["ops-settlement", date], queryFn: () => getSettlement(date) });
  const data = query.data;
  return <div className="space-y-4">
    <label className="block text-sm">
      Day
      <input type="date" value={date} max={today} onChange={event => setDate(event.target.value || today)}
        className="mt-1 block min-h-11 rounded-xl border border-slate-300 px-3" />
    </label>
    {query.isLoading && <p className="text-sm text-brand-textMuted">Loading…</p>}
    {query.isError && <p role="alert" className="text-sm text-rose-900">{opsError(query.error, "Couldn't load the day.")}</p>}
    {data && <>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Total label="Expected" value={data.totals.expected} />
        <Total label="Cash collected" value={data.totals.collected_cash} />
        <Total label="Paid by transfer" value={data.totals.collected_transfer} />
        <Total label="Cash to hand over" value={data.totals.to_hand_over} warn={Number(data.totals.to_hand_over) > 0} />
      </dl>
      {data.riders.length === 0
        ? <p className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm">No cash-on-delivery jobs on this day.</p>
        : <ul className="space-y-3">{data.riders.map(rider => <li key={rider.rider_key}>
          <RiderCard rider={rider} date={date} canManage={isAdmin} />
        </li>)}</ul>}
    </>}
  </div>;
}

function Total({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return <div className={`rounded-xl p-3 ${warn ? "bg-amber-50 text-amber-900" : "bg-slate-50"}`}>
    <dt className="text-xs">{label}</dt>
    <dd className="text-lg font-bold">{formatNaira(value)}</dd>
  </div>;
}

function RiderCard({ rider, date, canManage }: { rider: RiderSettlement; date: string; canManage: boolean }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState(Number(rider.to_hand_over) > 0 ? String(Number(rider.to_hand_over)) : "");
  const [method, setMethod] = useState<"cash" | "transfer">("cash");
  const [error, setError] = useState<string | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["ops-settlement", date] });
  const record = useMutation({
    mutationFn: () => recordHandover({ rider_key: rider.rider_key, rider_name: rider.rider_name, date, amount, method }),
    onSuccess: () => { setAmount(""); void refresh(); },
    onError: (err) => setError(opsError(err, "Couldn't record the hand-over.")),
  });
  const undo = useMutation({
    mutationFn: (id: number) => deleteHandover(id),
    onSuccess: () => void refresh(),
    onError: (err) => setError(opsError(err, "Couldn't remove it.")),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    record.mutate();
  };
  return <article className={`space-y-3 rounded-2xl border bg-white p-4 shadow-sm ${rider.settled ? "border-emerald-300" : "border-amber-300"}`}>
    <div className="flex items-start justify-between gap-2">
      <div>
        <h2 className="font-semibold">{rider.rider_name || rider.rider_phone || "Rider"}</h2>
        <p className="text-sm text-brand-textMuted">{rider.delivered} of {rider.jobs} delivered</p>
      </div>
      <span className={`rounded-full px-2 py-1 text-xs font-semibold ${rider.settled ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
        {rider.settled ? "Settled" : "Check"}
      </span>
    </div>
    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
      <dt>Expected</dt><dd className="text-right">{formatNaira(rider.expected)}</dd>
      <dt>Cash collected</dt><dd className="text-right">{formatNaira(rider.collected_cash)}</dd>
      <dt>Paid by transfer</dt><dd className="text-right">{formatNaira(rider.collected_transfer)}</dd>
      <dt>Handed over</dt><dd className="text-right">{formatNaira(rider.handed_over)}</dd>
      <dt className="font-semibold">Cash still with rider</dt><dd className="text-right font-semibold">{formatNaira(rider.to_hand_over)}</dd>
    </dl>
    {rider.flags.length > 0 && <ul className="space-y-1 text-sm text-amber-900">
      {rider.flags.map(flag => <li key={flag}>
        • {FLAG_LABEL[flag]}{flag === "short" ? `: ${formatNaira(rider.short)}` : flag === "over" ? `: ${formatNaira(rider.over)}` : ""}
      </li>)}
    </ul>}
    <details className="text-sm">
      <summary className="min-h-10 cursor-pointer py-2">Deliveries ({rider.items.length})</summary>
      <ul className="space-y-1">
        {rider.items.map(item => <li key={item.request_id} className="flex justify-between gap-2">
          <span>{item.customer_name || `#${item.request_id}`}{item.merchant ? ` (${item.merchant})` : ""}</span>
          <span>{item.collected === null ? `Waiting · ${formatNaira(item.expected)}`
            : `${formatNaira(item.collected)} ${item.method ?? ""} of ${formatNaira(item.expected)}`}</span>
        </li>)}
      </ul>
    </details>
    {rider.handovers.length > 0 && <ul className="space-y-1 text-sm">
      {rider.handovers.map(handover => <li key={handover.id} className="flex items-center justify-between gap-2">
        <span>Handed over {formatNaira(handover.amount)} by {handover.method}</span>
        {canManage && <button type="button" disabled={undo.isPending} onClick={() => undo.mutate(handover.id)}
          className="min-h-10 px-2 text-rose-800 disabled:opacity-50">Undo</button>}
      </li>)}
    </ul>}
    {canManage && <form onSubmit={submit} className="flex flex-wrap items-end gap-2 text-sm" aria-label="Record hand-over">
      <label className="flex-1">
        Amount handed over (₦)
        <input inputMode="decimal" required value={amount} onChange={event => setAmount(event.target.value.replace(/[^\d.]/g, ""))}
          className="mt-1 block min-h-11 w-full rounded-xl border border-slate-300 px-3" />
      </label>
      <label>
        <span className="sr-only">How</span>
        <select value={method} onChange={event => setMethod(event.target.value as "cash" | "transfer")}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-2">
          <option value="cash">Cash</option>
          <option value="transfer">Transfer</option>
        </select>
      </label>
      <button type="submit" disabled={record.isPending || !amount}
        className="min-h-11 rounded-xl bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">Record</button>
    </form>}
    {error && <p role="alert" className="text-sm text-rose-900">{error}</p>}
  </article>;
}
