"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { useTeamRole } from "@/features/settings/use-team-role";

import { getStayUnits, staysKeys } from "./api";
import { formatNaira, formatStayDate } from "./dates";
import { STAY_INVOICE_FEE_NOTE } from "./fee-note";
import { addRooms, deleteRoom, getRoomBoard, getUnitSettings, hotelKeys, renameRoom, saveUnitSettings } from "./hotel-api";
import type { LongStayDiscount, PriceRule, StayRoom, StayUnit, UnitSettings } from "./types";

/** "101-105, 201" → ["101", ..., "105", "201"]. Ranges are numeric and capped at 200 rooms. */
export function parseRoomNames(input: string): string[] {
  const names: string[] = [];
  for (const part of input.split(/[,\n]/).map((p) => p.trim()).filter(Boolean)) {
    const range = /^(\d{1,5})\s*[-–]\s*(\d{1,5})$/.exec(part);
    if (range) {
      const [from, to] = [Number(range[1]), Number(range[2])];
      if (to >= from && to - from < 200) for (let n = from; n <= to; n += 1) names.push(String(n));
      else names.push(part);
    } else {
      names.push(part.slice(0, 20));
    }
  }
  return [...new Set(names)].slice(0, 200);
}

export function UnitSettingsList() {
  const { isAdmin } = useTeamRole();
  const units = useQuery({ queryKey: staysKeys.units, queryFn: getStayUnits });
  if (units.isLoading) return <p className="text-sm text-brand-textMuted">Loading your stays…</p>;
  if (units.isError) return <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(units.error, "Could not load your stays.")}</p>;
  const list = (units.data ?? []).filter((u) => u.is_active);
  if (!isAdmin) return <p className="rounded-xl bg-white p-4 text-sm">Only the business owner or an admin can change prices and rooms.</p>;
  if (list.length === 0) return <p className="rounded-xl bg-white p-4 text-sm">Add a stay first, then set its rooms and prices here.</p>;
  return <div className="space-y-6">{list.map((u) => <UnitSettingsCard key={u.product_id} unit={u} />)}</div>;
}

function UnitSettingsCard({ unit }: { unit: StayUnit }) {
  return (
    <section aria-labelledby={`unit-${unit.product_id}`} className="space-y-4 rounded-2xl border border-brand-border bg-white p-4">
      <div>
        <h2 id={`unit-${unit.product_id}`} className="text-lg font-semibold">{unit.name}</h2>
        <p className="text-sm text-brand-textMuted">{formatNaira(unit.nightly_price)} a night · {unit.units_available} available</p>
      </div>
      <RoomsSetup unit={unit} />
      <PricingSettings unit={unit} />
    </section>
  );
}

function RoomsSetup({ unit }: { unit: StayUnit }) {
  const queryClient = useQueryClient();
  const board = useQuery({ queryKey: hotelKeys.rooms("setup"), queryFn: () => getRoomBoard() });
  const [input, setInput] = useState("");
  const rooms = (board.data?.rooms ?? []).filter((r) => r.product_id === unit.product_id);
  const names = parseRoomNames(input);
  const room = useMutation({
    mutationFn: () => addRooms(unit.product_id, names),
    onSuccess: () => { setInput(""); void queryClient.invalidateQueries({ queryKey: ["stays"] }); },
  });
  const left = unit.units_available - rooms.length;
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">Room numbers <span className="font-normal text-brand-textMuted">(optional)</span></h3>
      <p className="text-sm text-brand-textMuted">
        Name each of your {unit.units_available} {unit.units_available === 1 ? "room" : "rooms"} so the front desk can assign them and housekeeping can mark them clean.
      </p>
      {rooms.length > 0 && <ul className="flex flex-wrap gap-2">{rooms.map((r) => <RoomChip key={r.id} room={r} />)}</ul>}
      {left > 0 ? (
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (names.length) room.mutate(); }}>
          <label className="min-w-0 flex-1 text-sm font-medium">
            <span className="sr-only">Room numbers</span>
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={`e.g. 101-${100 + Math.min(left, 9)}, Penthouse`}
              className="min-h-11 w-full rounded-lg border px-3" />
          </label>
          <button type="submit" disabled={!names.length || names.length > left || room.isPending}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-brand-evergreen px-4 font-semibold text-white disabled:opacity-50">
            <Plus aria-hidden className="h-4 w-4" /> Add {names.length > 1 ? `${names.length} rooms` : "room"}
          </button>
          {names.length > left && <p className="w-full text-sm text-red-700">You can add {left} more. Raise the number available on the stay first.</p>}
        </form>
      ) : (
        <p className="text-sm text-brand-textMuted">All {unit.units_available} rooms are named.</p>
      )}
      {room.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(room.error, "Could not add rooms.")}</p>}
    </div>
  );
}

function RoomChip({ room }: { room: StayRoom }) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(room.name);
  const done = () => void queryClient.invalidateQueries({ queryKey: ["stays"] });
  const rename = useMutation({ mutationFn: () => renameRoom(room.id, { name: name.trim() }), onSuccess: () => { setEditing(false); done(); } });
  const remove = useMutation({ mutationFn: () => deleteRoom(room.id), onSuccess: done });
  if (editing) {
    return (
      <li className="w-full">
        <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) rename.mutate(); }}>
          <input aria-label="Room name" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} className="min-h-11 w-28 rounded-lg border px-3" />
          <button type="submit" className="min-h-11 rounded-lg bg-brand-evergreen px-3 font-semibold text-white">Save</button>
          <button type="button" onClick={() => remove.mutate()} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-3 font-semibold text-red-700">
            <Trash2 aria-hidden className="h-4 w-4" /> Remove
          </button>
          <button type="button" onClick={() => setEditing(false)} className="min-h-11 px-2">Cancel</button>
        </form>
        {(rename.isError || remove.isError) && (
          <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(rename.error ?? remove.error, "Could not save.")}</p>
        )}
      </li>
    );
  }
  return (
    <li>
      <button type="button" onClick={() => setEditing(true)} className="min-h-11 rounded-lg border border-brand-border px-3 font-semibold" aria-label={`Edit room ${room.name}`}>
        {room.name}
      </button>
    </li>
  );
}

const emptyRule = (): PriceRule => ({ label: "", start_date: "", end_date: "", nightly_price: "", weekend_price: "" });

function PricingSettings({ unit }: { unit: StayUnit }) {
  const settings = useQuery({ queryKey: hotelKeys.settings(unit.product_id), queryFn: () => getUnitSettings(unit.product_id) });
  if (settings.isLoading) return <p className="text-sm text-brand-textMuted">Loading prices…</p>;
  if (settings.isError || !settings.data) return <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(settings.error, "Could not load prices.")}</p>;
  return <PricingForm unit={unit} initial={settings.data} />;
}

function PricingForm({ unit, initial }: { unit: StayUnit; initial: UnitSettings }) {
  const queryClient = useQueryClient();
  const [rules, setRules] = useState<PriceRule[]>(initial.price_rules);
  const [discounts, setDiscounts] = useState<LongStayDiscount[]>(initial.long_stay_discounts);
  const [deposit, setDeposit] = useState(initial.deposit_percent ? String(initial.deposit_percent) : "");
  const [hours, setHours] = useState(String(initial.balance_due_hours));
  const [requireId, setRequireId] = useState(initial.require_guest_id);
  const save = useMutation({
    mutationFn: () => saveUnitSettings(unit.product_id, {
      price_rules: rules.map((r) => ({ ...r, label: r.label?.trim() || null, weekend_price: r.weekend_price || null })),
      long_stay_discounts: discounts,
      deposit_percent: deposit ? Number(deposit) : null,
      balance_due_hours: Number(hours) || 0,
      require_guest_id: requireId,
    }),
    onSuccess: (data) => queryClient.setQueryData(hotelKeys.settings(unit.product_id), data),
  });
  const setRule = (i: number, patch: Partial<PriceRule>) => setRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const setDiscount = (i: number, patch: Partial<LongStayDiscount>) => setDiscounts((ds) => ds.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const depositPct = Number(deposit);
  const exampleTotal = Number(unit.nightly_price) * 2;
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <fieldset className="space-y-2">
        <legend className="font-semibold">Seasonal prices</legend>
        <p className="text-sm text-brand-textMuted">Charge a different nightly price for set dates, e.g. Detty December or Easter. Dates can’t overlap.</p>
        {rules.map((rule, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <label className="col-span-2 font-medium">Name
              <input value={rule.label ?? ""} maxLength={60} onChange={(e) => setRule(i, { label: e.target.value })} placeholder="e.g. Detty December"
                className="mt-1 min-h-11 w-full rounded-lg border bg-white px-3" />
            </label>
            <label className="font-medium">First night
              <input type="date" required value={rule.start_date} onChange={(e) => setRule(i, { start_date: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-white px-2" />
            </label>
            <label className="font-medium">Last night
              <input type="date" required min={rule.start_date || undefined} value={rule.end_date} onChange={(e) => setRule(i, { end_date: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-white px-2" />
            </label>
            <label className="font-medium">Price a night (₦)
              <input type="number" required min="1" step="0.01" inputMode="decimal" value={rule.nightly_price} onChange={(e) => setRule(i, { nightly_price: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-white px-3" />
            </label>
            <label className="font-medium">Fri &amp; Sat (₦, optional)
              <input type="number" min="1" step="0.01" inputMode="decimal" value={rule.weekend_price ?? ""} onChange={(e) => setRule(i, { weekend_price: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border bg-white px-3" />
            </label>
            <button type="button" onClick={() => setRules((rs) => rs.filter((_, j) => j !== i))} className="col-span-2 min-h-11 justify-self-start font-semibold text-red-700">
              Remove {rule.start_date ? `(${formatStayDate(rule.start_date)})` : ""}
            </button>
          </div>
        ))}
        <button type="button" onClick={() => setRules((rs) => [...rs, emptyRule()])} className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-brand-border px-3 font-semibold">
          <Plus aria-hidden className="h-4 w-4" /> Add seasonal price
        </button>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-semibold">Long-stay discounts</legend>
        <p className="text-sm text-brand-textMuted">e.g. 10% off for 7 nights or more. The biggest discount the guest qualifies for is used.</p>
        {discounts.map((d, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2 text-sm">
            <label className="font-medium">Nights or more
              <input type="number" min="2" max="365" required value={d.min_nights} onChange={(e) => setDiscount(i, { min_nights: Number(e.target.value) })} className="mt-1 min-h-11 w-24 rounded-lg border px-3" />
            </label>
            <label className="font-medium">% off
              <input type="number" min="1" max="90" required value={d.percent} onChange={(e) => setDiscount(i, { percent: Number(e.target.value) })} className="mt-1 min-h-11 w-20 rounded-lg border px-3" />
            </label>
            <button type="button" aria-label="Remove discount" onClick={() => setDiscounts((ds) => ds.filter((_, j) => j !== i))} className="flex h-11 w-11 items-center justify-center text-red-700">
              <Trash2 aria-hidden className="h-4 w-4" />
            </button>
          </div>
        ))}
        {discounts.length < 5 && (
          <button type="button" onClick={() => setDiscounts((ds) => [...ds, { min_nights: ds.length ? 28 : 7, percent: ds.length ? 20 : 10 }])}
            className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-brand-border px-3 font-semibold">
            <Plus aria-hidden className="h-4 w-4" /> Add discount
          </button>
        )}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-semibold">Deposit and balance</legend>
        <p className="text-sm text-brand-textMuted">Ask for part of the price to secure the dates, and the rest before arrival. Leave empty to take full payment.</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <label className="font-medium">Deposit %
            <input type="number" min="10" max="90" value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="e.g. 50" className="mt-1 min-h-11 w-24 rounded-lg border px-3" />
          </label>
          <label className="font-medium">Balance due (hours before check-in)
            <input type="number" min="0" max="336" value={hours} onChange={(e) => setHours(e.target.value)} className="mt-1 min-h-11 w-24 rounded-lg border px-3" />
          </label>
        </div>
        {depositPct >= 10 && depositPct <= 90 && exampleTotal > 0 && (
          <p className="text-sm text-brand-textMuted">
            For 2 nights ({formatNaira(exampleTotal)}): {formatNaira(exampleTotal * depositPct / 100)} now, {formatNaira(exampleTotal * (100 - depositPct) / 100)} due {hours || 0} hours before check-in. When the deposit is paid we create the balance invoice and send it to the guest automatically, then remind them before it&apos;s due. You can change or waive it on the booking. {STAY_INVOICE_FEE_NOTE}
          </p>
        )}
      </fieldset>

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-brand-border p-3 text-sm">
        <input type="checkbox" checked={requireId} onChange={(e) => setRequireId(e.target.checked)} className="mt-1 h-5 w-5" />
        <span>
          <span className="block font-semibold">Require ID before check-in details</span>
          <span className="block text-brand-textMuted">Guests who book on your store upload a photo of their ID. The address is only sent after you approve it.</span>
        </span>
      </label>

      {save.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(save.error, "Could not save. Please check the dates and prices.")}</p>}
      {save.isSuccess && !save.isPending && <p role="status" className="text-sm text-emerald-800">Saved. New bookings use these prices.</p>}
      <button type="submit" disabled={save.isPending} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
        {save.isPending ? "Saving…" : "Save prices & rules"}
      </button>
    </form>
  );
}
