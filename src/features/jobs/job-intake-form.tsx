"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Plus, Trash2, X } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { useNextStep } from "@/features/next-steps/next-step-provider";
import { featureUsageKey, useFeatureUsage } from "@/features/next-steps/use-feature-usage";

import { addJobPhoto, createJob, findCustomers, jobsKeys, listStaff } from "./api";
import { ITEM_PRESETS, cleanIdentifiers, defaultItemForNiche, identifierRows, lagosIsoDate, presetFor } from "./logic";
import { preparePhoto } from "./photo";
import type { Identifier } from "./types";

const MAX_PHOTOS = 6;
const input = "min-h-11 w-full rounded-xl border border-brand-border bg-white px-3";
const label = "block text-sm font-semibold";

function useDebounced(value: string, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export function JobIntakeForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { completed } = useNextStep();
  const { data: usage } = useFeatureUsage();
  const staff = useQuery({ queryKey: jobsKeys.staff, queryFn: listStaff });

  const [itemType, setItemType] = useState<string | null>(null);
  const preset = presetFor(itemType ?? defaultItemForNiche(usage?.business_niche));
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [rows, setRows] = useState<Identifier[] | null>(null);
  const identifiers = rows ?? identifierRows(preset.key, []);
  const [complaint, setComplaint] = useState("");
  const [condition, setCondition] = useState("");
  const [promised, setPromised] = useState("");
  const [assigned, setAssigned] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [pickedCustomer, setPickedCustomer] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const lookup = useDebounced(name.trim());
  const customers = useQuery({
    queryKey: ["jobs", "customers", lookup],
    queryFn: () => findCustomers(lookup),
    enabled: lookup.length >= 2 && !pickedCustomer,
    staleTime: 30_000,
  });

  const chooseType = (key: string) => {
    setItemType(key);
    setRows(identifierRows(key, identifiers));
  };

  const setRow = (index: number, patch: Partial<Identifier>) =>
    setRows(identifiers.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const addPhotos = async (files: FileList | null) => {
    setPhotoError(null);
    if (!files) return;
    const next = [...photos];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_PHOTOS) {
        setPhotoError(`Up to ${MAX_PHOTOS} photos per job card.`);
        break;
      }
      try {
        next.push(await preparePhoto(file));
      } catch (error) {
        setPhotoError(error instanceof Error ? error.message : "Could not add this photo.");
      }
    }
    setPhotos(next);
    if (fileRef.current) fileRef.current.value = "";
  };

  const save = useMutation({
    mutationFn: async () => {
      const job = await createJob({
        customer_name: name.trim(),
        customer_phone: phone.trim() || null,
        customer_email: email.trim() || null,
        item_type: preset.key,
        item_description: description.trim(),
        identifiers: cleanIdentifiers(identifiers),
        complaint: complaint.trim() || null,
        condition_notes: condition.trim() || null,
        promised_date: promised || null,
        assigned_user_id: assigned ? Number(assigned) : null,
      });
      let failed = 0;
      for (const photo of photos) {
        try {
          await addJobPhoto(job.id, photo);
        } catch {
          failed += 1;
        }
      }
      return { job, failed };
    },
    onSuccess: ({ job, failed }) => {
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
      void queryClient.invalidateQueries({ queryKey: featureUsageKey });
      completed("job_card_created", { jobId: job.id });
      router.push(`/dashboard/jobs/${job.id}${failed ? `?photos_failed=${failed}` : ""}`);
    },
  });

  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <fieldset className="space-y-3">
        <legend className="text-lg font-semibold">What did they leave?</legend>
        <div className="flex flex-wrap gap-2">
          {ITEM_PRESETS.map((p) => (
            <button key={p.key} type="button" aria-pressed={p.key === preset.key} onClick={() => chooseType(p.key)}
              className={`min-h-11 rounded-full border px-4 text-sm font-medium ${p.key === preset.key ? "border-brand-evergreen bg-brand-evergreen text-white" : "border-brand-border bg-white"}`}>
              {p.label}
            </button>
          ))}
        </div>
        <div>
          <label className={label} htmlFor="job-desc">Description</label>
          <input id="job-desc" required maxLength={200} value={description} onChange={(e) => setDescription(e.target.value)}
            placeholder={preset.placeholder} className={input} />
        </div>
        <div className="space-y-2">
          <p className={label}>Details to identify it <span className="font-normal text-brand-textMuted">(optional)</span></p>
          {identifiers.map((row, index) => (
            <div key={index} className="flex gap-2">
              <input aria-label="Detail name" value={row.name} maxLength={40} onChange={(e) => setRow(index, { name: e.target.value })}
                placeholder="e.g. Plate number" className={`${input} w-2/5`} />
              <input aria-label={row.name || "Detail value"} value={row.value} maxLength={80} onChange={(e) => setRow(index, { value: e.target.value })}
                className={`${input} flex-1`} />
              <button type="button" aria-label={`Remove ${row.name || "detail"}`} onClick={() => setRows(identifiers.filter((_, i) => i !== index))}
                className="grid min-h-11 min-w-11 place-items-center rounded-xl border border-brand-border bg-white">
                <X aria-hidden className="h-4 w-4" />
              </button>
            </div>
          ))}
          {identifiers.length < 10 && (
            <button type="button" onClick={() => setRows([...identifiers, { name: "", value: "" }])}
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-jadeText">
              <Plus aria-hidden className="h-4 w-4" /> Add a detail
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-lg font-semibold">Customer</legend>
        <div className="relative">
          <label className={label} htmlFor="job-name">Name</label>
          <input id="job-name" required maxLength={100} autoComplete="off" value={name}
            onChange={(e) => { setName(e.target.value); setPickedCustomer(false); }} className={input} />
          {!pickedCustomer && (customers.data?.length ?? 0) > 0 && (
            <ul className="mt-1 divide-y rounded-xl border border-brand-border bg-white text-sm" aria-label="Past customers">
              {customers.data!.map((c) => (
                <li key={`${c.name}-${c.phone}-${c.email}`}>
                  <button type="button" className="min-h-11 w-full px-3 py-2 text-left" onClick={() => {
                    setName(c.name); setPhone(c.phone ?? ""); setEmail(c.email ?? ""); setPickedCustomer(true);
                  }}>
                    <span className="font-medium">{c.name}</span>{" "}
                    <span className="text-brand-textMuted">{c.phone ?? c.email ?? ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="job-phone">Phone (WhatsApp)</label>
            <input id="job-phone" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 123 4567" className={input} />
          </div>
          <div>
            <label className={label} htmlFor="job-email">Email <span className="font-normal text-brand-textMuted">(optional)</span></label>
            <input id="job-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
          </div>
        </div>
        <p className="text-xs text-brand-textMuted">We message the customer when it is ready, using their phone or email.</p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-lg font-semibold">The problem and its condition</legend>
        <div>
          <label className={label} htmlFor="job-complaint">What the customer says is wrong</label>
          <textarea id="job-complaint" rows={2} maxLength={2000} value={complaint} onChange={(e) => setComplaint(e.target.value)} className={`${input} py-2`} />
        </div>
        <div>
          <label className={label} htmlFor="job-condition">Condition when received</label>
          <textarea id="job-condition" rows={2} maxLength={2000} value={condition} onChange={(e) => setCondition(e.target.value)}
            placeholder="Scratches, dents, missing parts…" className={`${input} py-2`} />
        </div>
        <div>
          <p className={label}>Photos <span className="font-normal text-brand-textMuted">({photos.length}/{MAX_PHOTOS})</span></p>
          <div className="mt-2 flex flex-wrap gap-2">
            {photos.map((photo, index) => (
              <div key={index} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`data:image/jpeg;base64,${photo}`} alt={`Photo ${index + 1}`} className="h-20 w-20 rounded-xl object-cover" />
                <button type="button" aria-label={`Remove photo ${index + 1}`} onClick={() => setPhotos(photos.filter((_, i) => i !== index))}
                  className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-white shadow">
                  <Trash2 aria-hidden className="h-4 w-4" />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="grid h-20 w-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-brand-border bg-white text-xs text-brand-textMuted">
                <span className="flex flex-col items-center gap-1"><Camera aria-hidden className="h-5 w-5" />Add photo</span>
                <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple className="sr-only"
                  onChange={(e) => void addPhotos(e.target.files)} />
              </label>
            )}
          </div>
          {photoError && <p role="alert" className="mt-1 text-sm text-red-700">{photoError}</p>}
        </div>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="sr-only">Promise and staff</legend>
        <div>
          <label className={label} htmlFor="job-promised">Promised date</label>
          <input id="job-promised" type="date" min={lagosIsoDate()} value={promised} onChange={(e) => setPromised(e.target.value)} className={input} />
        </div>
        {(staff.data?.length ?? 0) > 1 && (
          <div>
            <label className={label} htmlFor="job-staff">Assigned to</label>
            <select id="job-staff" value={assigned} onChange={(e) => setAssigned(e.target.value)} className={input}>
              <option value="">Nobody yet</option>
              {staff.data!.map((s) => <option key={s.user_id} value={s.user_id}>{s.name}</option>)}
            </select>
          </div>
        )}
      </fieldset>

      {save.isError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{getApiErrorMessage(save.error, "Could not save the job card. Please try again.")}</p>}
      <button type="submit" disabled={save.isPending}
        className="min-h-12 w-full rounded-xl bg-brand-evergreen px-5 font-semibold text-white disabled:opacity-60">
        {save.isPending ? "Saving…" : "Save job card"}
      </button>
    </form>
  );
}
