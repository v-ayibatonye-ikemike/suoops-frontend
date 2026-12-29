"use client";

import { useState } from "react";
import { Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getApiErrorMessage } from "@/api/errors";
import { Drawer } from "@/components/ui/drawer";
import { useTeamRole } from "@/features/settings/use-team-role";

import { formatStayDate, lagosToday } from "./dates";
import {
  createRegisterEntry,
  deleteRegisterEntry,
  getRegister,
  getRegisterEntry,
  getRegisterPhoto,
  hotelKeys,
  purgeRegister,
  uploadRegisterPhoto,
  type RegisterBody,
} from "./hotel-api";
import type { IdType, RegisterEntry } from "./types";

export const ID_TYPE_LABEL: Record<IdType, string> = {
  nin: "NIN",
  passport: "International passport",
  drivers_licence: "Driver’s licence",
  voters_card: "Voter’s card",
  other: "Other ID",
};

const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";

/** Private digital guest register (owner and admins only). */
export function GuestRegister() {
  const { isAdmin, loading } = useTeamRole();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const entries = useQuery({ queryKey: hotelKeys.register(q), queryFn: () => getRegister(q.trim() || undefined), enabled: isAdmin });

  if (loading) return null;
  if (!isAdmin) return <p className="rounded-xl bg-white p-4 text-sm">Only the business owner or an admin can see the guest register.</p>;
  return (
    <div className="space-y-4">
      <PrivacyNote />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setAdding(true)} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-evergreen px-4 font-semibold text-white">
          <Plus aria-hidden className="h-5 w-5" /> Add guest
        </button>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search by name</span>
          <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="min-h-12 w-full rounded-xl border px-3" />
        </label>
      </div>
      {entries.isLoading && <p className="text-sm text-brand-textMuted">Loading…</p>}
      {entries.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(entries.error, "Could not load the register.")}</p>}
      {entries.data && entries.data.length === 0 && <p className="rounded-xl bg-white p-4 text-sm text-brand-textMuted">No guests recorded{q ? " with that name" : " yet"}.</p>}
      <ul className="space-y-2">
        {entries.data?.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => setOpenId(e.id)} className="block min-h-14 w-full rounded-xl border border-brand-border bg-white p-3 text-left">
              <span className="block font-semibold">{e.full_name}</span>
              <span className="block text-sm text-brand-textMuted">
                {formatStayDate(e.arrival_date)}{e.departure_date ? ` → ${formatStayDate(e.departure_date)}` : ""} · {ID_TYPE_LABEL[e.id_type]} {e.id_number ?? ""} · {e.guests_count} guest{e.guests_count === 1 ? "" : "s"}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <PurgeSection />
      {adding && <AddGuestDrawer onClose={() => setAdding(false)} onCreated={(id) => { setAdding(false); setOpenId(id); }} />}
      {openId !== null && <EntryDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function PrivacyNote() {
  return (
    <div className="flex gap-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-950">
      <ShieldCheck aria-hidden className="h-5 w-5 shrink-0" />
      <p>
        Guest details and ID photos are personal data under the Nigeria Data Protection Act (NDPA) 2023. Only you and your admins can see them; they never appear on your store. Collect only what you need, tell guests why, and delete old records you no longer need.
      </p>
    </div>
  );
}

function AddGuestDrawer({ onClose, onCreated }: { onClose: () => void; onCreated: (id: number) => void }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<RegisterBody>({
    full_name: "", phone: "", id_type: "nin", id_number: "", nationality: "Nigerian", arriving_from: "", next_destination: "",
    guests_count: 1, arrival_date: lagosToday(), departure_date: "", signature_name: "", consent: false,
  });
  const [photo, setPhoto] = useState<File | null>(null);
  const set = (patch: Partial<RegisterBody>) => setForm((f) => ({ ...f, ...patch }));
  const save = useMutation({
    mutationFn: async () => {
      const clean = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, typeof v === "string" ? v.trim() || null : v])) as unknown as RegisterBody;
      const entry = await createRegisterEntry(clean);
      return photo ? uploadRegisterPhoto(entry.id, photo) : entry;
    },
    onSuccess: (entry) => { void queryClient.invalidateQueries({ queryKey: ["stays", "register"] }); onCreated(entry.id); },
  });
  const input = "mt-1 min-h-11 w-full rounded-lg border px-3";
  return (
    <Drawer open onClose={onClose} title="Add guest to register" size="max-w-md">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <label className="block text-sm font-medium">Full name
          <input required minLength={2} maxLength={120} value={form.full_name} onChange={(e) => set({ full_name: e.target.value })} className={input} />
        </label>
        <label className="block text-sm font-medium">Phone
          <input type="tel" inputMode="tel" maxLength={24} value={form.phone ?? ""} onChange={(e) => set({ phone: e.target.value })} className={input} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm font-medium">ID type
            <select value={form.id_type} onChange={(e) => set({ id_type: e.target.value as IdType })} className={`${input} bg-white`}>
              {(Object.keys(ID_TYPE_LABEL) as IdType[]).map((t) => <option key={t} value={t}>{ID_TYPE_LABEL[t]}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">ID number
            <input maxLength={40} autoComplete="off" value={form.id_number ?? ""} onChange={(e) => set({ id_number: e.target.value })} className={input} />
          </label>
        </div>
        <label className="block text-sm font-medium">ID photo (optional)
          <input type="file" accept={PHOTO_ACCEPT} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="mt-1 block min-h-11 w-full text-sm" />
        </label>
        <label className="block text-sm font-medium">Nationality
          <input maxLength={60} value={form.nationality ?? ""} onChange={(e) => set({ nationality: e.target.value })} className={input} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm font-medium">Arriving from
            <input maxLength={120} value={form.arriving_from ?? ""} onChange={(e) => set({ arriving_from: e.target.value })} placeholder="e.g. Abuja" className={input} />
          </label>
          <label className="text-sm font-medium">Going to next
            <input maxLength={120} value={form.next_destination ?? ""} onChange={(e) => set({ next_destination: e.target.value })} className={input} />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-sm font-medium">Arrival
            <input type="date" required value={form.arrival_date} onChange={(e) => set({ arrival_date: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border px-1" />
          </label>
          <label className="text-sm font-medium">Departure
            <input type="date" min={form.arrival_date} value={form.departure_date ?? ""} onChange={(e) => set({ departure_date: e.target.value })} className="mt-1 min-h-11 w-full rounded-lg border px-1" />
          </label>
          <label className="text-sm font-medium">Guests
            <input type="number" min={1} max={50} value={form.guests_count} onChange={(e) => set({ guests_count: Math.max(1, Number(e.target.value) || 1) })} className={input} />
          </label>
        </div>
        <label className="block text-sm font-medium">Guest signs by typing their name
          <input maxLength={120} value={form.signature_name ?? ""} onChange={(e) => set({ signature_name: e.target.value })} className={input} />
        </label>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-brand-border p-3 text-sm">
          <input type="checkbox" required checked={form.consent} onChange={(e) => set({ consent: e.target.checked })} className="mt-1 h-5 w-5" />
          <span>The guest agrees that these details are kept privately for the guest register and security, and deleted when no longer needed.</span>
        </label>
        {save.isError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(save.error, "Could not save. Please try again.")}</p>}
        <button type="submit" disabled={save.isPending || !form.consent} className="min-h-12 w-full rounded-xl bg-brand-evergreen font-semibold text-white disabled:opacity-50">
          {save.isPending ? "Saving…" : "Save guest"}
        </button>
      </form>
    </Drawer>
  );
}

function EntryDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const entry = useQuery({ queryKey: ["stays", "register", "entry", id], queryFn: () => getRegisterEntry(id), gcTime: 0 });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const photo = useMutation({
    mutationFn: () => getRegisterPhoto(id),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
  });
  const upload = useMutation({
    mutationFn: (file: File) => uploadRegisterPhoto(id, file),
    onSuccess: (data) => queryClient.setQueryData(["stays", "register", "entry", id], data),
  });
  const remove = useMutation({
    mutationFn: () => deleteRegisterEntry(id),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["stays", "register"] }); onClose(); },
  });
  const e: RegisterEntry | undefined = entry.data;
  const row = (label: string, value: string | number | null | undefined) =>
    value ? <div className="flex justify-between gap-3 py-1"><dt className="text-brand-textMuted">{label}</dt><dd className="text-right font-medium">{value}</dd></div> : null;
  return (
    <Drawer open onClose={onClose} title={e?.full_name ?? "Guest"} size="max-w-md">
      {entry.isLoading && <p className="text-sm">Loading…</p>}
      {entry.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(entry.error, "Could not load this guest.")}</p>}
      {e && (
        <div className="space-y-3">
          <dl className="divide-y text-sm">
            {row("Phone", e.phone)}
            {row(ID_TYPE_LABEL[e.id_type], e.id_number ?? "Not recorded")}
            {row("Nationality", e.nationality)}
            {row("Arriving from", e.arriving_from)}
            {row("Going to next", e.next_destination)}
            {row("Guests", e.guests_count)}
            {row("Arrival", formatStayDate(e.arrival_date))}
            {row("Departure", e.departure_date ? formatStayDate(e.departure_date) : null)}
            {row("Signed as", e.signature_name)}
            {row("Consent given", e.consent_at ? new Date(e.consent_at).toLocaleString("en-NG", { timeZone: "Africa/Lagos" }) : null)}
          </dl>
          <div className="flex flex-wrap gap-2">
            {e.has_id_photo && (
              <button type="button" onClick={() => photo.mutate()} className="min-h-11 rounded-lg border border-brand-border px-3 font-semibold">View ID photo</button>
            )}
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-brand-border px-3 font-semibold">
              {upload.isPending ? "Uploading…" : e.has_id_photo ? "Replace ID photo" : "Add ID photo"}
              <input type="file" accept={PHOTO_ACCEPT} className="sr-only" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) upload.mutate(f); }} />
            </label>
          </div>
          {(photo.isError || upload.isError) && (
            <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(photo.error ?? upload.error, "Could not open or upload the photo.")}</p>
          )}
          {!confirmDelete ? (
            <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex min-h-11 items-center gap-1 font-semibold text-red-700">
              <Trash2 aria-hidden className="h-4 w-4" /> Delete this record
            </button>
          ) : (
            <div role="alertdialog" aria-label="Delete record" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">
              <p>Delete {e.full_name}’s record and ID photo for good?</p>
              <div className="mt-2 flex gap-2">
                <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className="min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white">Delete</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-11 px-3 font-semibold">Keep</button>
              </div>
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
}

function PurgeSection() {
  const queryClient = useQueryClient();
  const [months, setMonths] = useState(24);
  const [confirm, setConfirm] = useState(false);
  const purge = useMutation({
    mutationFn: () => purgeRegister(months),
    onSuccess: () => { setConfirm(false); void queryClient.invalidateQueries({ queryKey: ["stays"] }); },
  });
  return (
    <section aria-labelledby="purge" className="space-y-2 rounded-2xl border border-brand-border bg-white p-4 text-sm">
      <h2 id="purge" className="font-semibold">Delete old records</h2>
      <p className="text-brand-textMuted">Remove register entries, ID photos and guest ID uploads for stays that ended before a cut-off.</p>
      <label className="block font-medium">Older than
        <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-lg border bg-white px-3">
          {[6, 12, 24, 36, 60].map((m) => <option key={m} value={m}>{m} months</option>)}
        </select>
      </label>
      {!confirm ? (
        <button type="button" onClick={() => setConfirm(true)} className="min-h-11 rounded-lg border border-red-300 px-3 font-semibold text-red-700">Delete old records…</button>
      ) : (
        <div role="alertdialog" aria-label="Confirm delete" className="rounded-lg bg-red-50 p-3 text-red-900">
          <p>Permanently delete records older than {months} months? This can’t be undone.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={purge.isPending} onClick={() => purge.mutate()} className="min-h-11 rounded-lg bg-red-700 px-3 font-semibold text-white">Delete</button>
            <button type="button" onClick={() => setConfirm(false)} className="min-h-11 px-3 font-semibold">Cancel</button>
          </div>
        </div>
      )}
      {purge.isSuccess && (
        <p role="status" className="text-emerald-800">Deleted {purge.data.entries_deleted} register entr{purge.data.entries_deleted === 1 ? "y" : "ies"} and {purge.data.id_files_deleted} ID upload{purge.data.id_files_deleted === 1 ? "" : "s"}.</p>
      )}
      {purge.isError && <p role="alert" className="text-red-700">{getApiErrorMessage(purge.error, "Could not delete. Please try again.")}</p>}
    </section>
  );
}
