"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Copy, History, MessageCircle, Plus, Trash2 } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { useNextStep } from "@/features/next-steps/next-step-provider";

import { addJobNote, addJobPhoto, deleteJobPhoto, getJob, getJobPhoto, jobsKeys, setJobStatus, updateJob } from "./api";
import { JobInvoiceCard, JobInvoicePanel } from "./invoice-panel";
import { StatusBadge } from "./jobs-list";
import {
  HANDOVER_STATUSES,
  INVOICE_FIRST,
  QUOTE_STATUS_LABELS,
  QUOTE_STATUS_STYLES,
  STATUS_ACTIONS,
  formatNaira,
  handoverBlocked,
  jobShareText,
  lagosDate,
  lagosDateTime,
  lagosIsoDate,
  sortNextStatuses,
  whatsappShareUrl,
} from "./logic";
import { preparePhoto } from "./photo";
import type { JobDetail as Job, JobStatus } from "./types";

const MAX_PHOTOS = 6;
const card = "rounded-2xl border border-brand-border bg-white p-4";

function Photo({ jobId, photoId, onDelete }: { jobId: number; photoId: number; onDelete: () => void }) {
  const photo = useQuery({ queryKey: jobsKeys.photo(jobId, photoId), queryFn: () => getJobPhoto(jobId, photoId), staleTime: Infinity });
  return (
    <div className="relative">
      {photo.data ? (
        <a href={photo.data} target="_blank" rel="noopener noreferrer" aria-label="Open photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.data} alt="Intake photo" className="h-24 w-24 rounded-xl object-cover" />
        </a>
      ) : <div className="h-24 w-24 animate-pulse rounded-xl bg-slate-100" />}
      <button type="button" aria-label="Delete photo" onClick={onDelete}
        className="absolute -right-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-white shadow">
        <Trash2 aria-hidden className="h-4 w-4" />
      </button>
    </div>
  );
}

function StatusActions({ job, onChanged }: { job: Job; onChanged: (job: Job) => void }) {
  const { completed } = useNextStep();
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const [warning, setWarning] = useState<string | null>(null);
  const move = useMutation({
    mutationFn: (status: JobStatus) => setJobStatus(job.id, status, note.trim(), notify),
    onSuccess: (updated, status) => {
      setNote("");
      setWarning(updated.warning ?? null);
      onChanged(updated);
      if (status === "ready") completed("job_ready", { jobId: job.id });
    },
  });
  const go = (status: JobStatus) => {
    // Unpaid at handover: warn, don't block.
    if (status === "collected" && job.invoice && !job.invoice.paid
      && !window.confirm(`Invoice ${job.invoice.invoice_id} is not fully paid yet. Hand the item over anyway?`)) return;
    move.mutate(status);
  };
  const blocked = handoverBlocked(job);
  const next = sortNextStatuses(job.status, job.next_statuses).filter((s) => !(blocked && HANDOVER_STATUSES.includes(s)));
  if (!next.length) {
    return warning ? <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{warning}</p> : null;
  }
  const [main, ...rest] = next;
  const hasContact = Boolean(job.customer_phone || job.customer_email);
  return (
    <section className={`${card} space-y-3`} aria-label="Move this job">
      <button type="button" disabled={move.isPending} onClick={() => go(main)}
        className="min-h-12 w-full rounded-xl bg-brand-evergreen px-5 font-semibold text-white disabled:opacity-60">
        {STATUS_ACTIONS[main]}
      </button>
      <div className="flex flex-wrap gap-2">
        {rest.map((status) => (
          <button key={status} type="button" disabled={move.isPending} onClick={() => go(status)}
            className={`min-h-11 rounded-xl border px-4 text-sm font-semibold disabled:opacity-60 ${status === "cancelled" ? "border-red-200 text-red-700" : "border-brand-border"}`}>
            {STATUS_ACTIONS[status]}
          </button>
        ))}
      </div>
      <label className="block text-sm">
        <span className="font-semibold">Note with this change</span> <span className="text-brand-textMuted">(only your team sees it)</span>
        <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Waiting for brake pads"
          className="mt-1 min-h-11 w-full rounded-xl border border-brand-border px-3" />
      </label>
      {blocked && <p className="text-sm text-amber-900">Ready and Collected unlock after you create the invoice. <a href="#invoice" className="font-semibold underline">{INVOICE_FIRST}</a></p>}
      {warning && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{warning}</p>}
      {next.includes("ready") && hasContact && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="h-5 w-5" />
          Message the customer when I mark it ready
        </label>
      )}
      {move.isError && <p role="alert" className="text-sm text-red-700">{getApiErrorMessage(move.error, "Could not update the job.")}</p>}
    </section>
  );
}

function EditPlan({ job, onChanged }: { job: Job; onChanged: (job: Job) => void }) {
  const [promised, setPromised] = useState(job.promised_date ?? "");
  const save = useMutation({ mutationFn: () => updateJob(job.id, { promised_date: promised || null }), onSuccess: onChanged });
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <label className="text-sm">
        <span className="block font-semibold">Promised date</span>
        <input type="date" min={lagosIsoDate()} value={promised} onChange={(e) => setPromised(e.target.value)}
          className="mt-1 min-h-11 rounded-xl border border-brand-border px-3" />
      </label>
      <button type="submit" disabled={save.isPending || promised === (job.promised_date ?? "")}
        className="min-h-11 rounded-xl border border-brand-border px-4 text-sm font-semibold disabled:opacity-50">Save date</button>
      {save.isError && <p role="alert" className="w-full text-sm text-red-700">{getApiErrorMessage(save.error, "Could not save the date.")}</p>}
    </form>
  );
}

export function JobDetail({ id }: { id: number }) {
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const photosFailed = Number(params?.get("photos_failed") ?? 0);
  const job = useQuery({ queryKey: jobsKeys.detail(id), queryFn: () => getJob(id), enabled: Number.isFinite(id) });
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState("");
  const [photoError, setPhotoError] = useState<string | null>(null);

  const refresh = (updated: Job) => {
    queryClient.setQueryData(jobsKeys.detail(id), updated);
    void queryClient.invalidateQueries({ queryKey: ["jobs", "list"] });
  };
  const addNote = useMutation({ mutationFn: () => addJobNote(id, note.trim()), onSuccess: (j) => { setNote(""); refresh(j); } });
  const upload = useMutation({
    mutationFn: async (files: FileList) => {
      for (const file of Array.from(files)) await addJobPhoto(id, await preparePhoto(file));
    },
    onError: (error) => setPhotoError(error instanceof Error && !("response" in error) ? error.message : getApiErrorMessage(error, "Could not add the photo.")),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: jobsKeys.detail(id) }),
  });
  const removePhoto = useMutation({
    mutationFn: (photoId: number) => deleteJobPhoto(id, photoId),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: jobsKeys.detail(id) }),
  });

  if (job.isLoading) return <p className="py-10 text-center text-sm text-brand-textMuted">Loading job card…</p>;
  if (job.isError || !job.data) {
    return <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{getApiErrorMessage(job.error, "Could not load this job card.")}</p>;
  }
  const j = job.data;
  const share = jobShareText(j.customer_name, j.tag, j.item_description, j.public_url);

  return (
    <div className="space-y-4">
      <header className={card}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-brand-textMuted">{j.tag}</p>
            <h1 className="break-words text-2xl font-bold">{j.item_description}</h1>
            {j.item_count && <p className="text-sm text-brand-textMuted">{j.item_count} item(s)</p>}
          </div>
          <StatusBadge status={j.status} />
        </div>
        {j.promised_date && (
          <p className={`mt-2 text-sm ${j.overdue ? "font-semibold text-red-700" : ""}`}>
            {j.overdue ? "Overdue: promised for " : "Promised for "}{lagosDate(j.promised_date)}
          </p>
        )}
        {j.assigned_name && <p className="mt-1 text-sm">Assigned to {j.assigned_name}</p>}
        {j.ready_notified_at && <p className="mt-1 text-xs text-brand-textMuted">Customer told it is ready {lagosDateTime(j.ready_notified_at)}</p>}
      </header>

      {photosFailed > 0 && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{photosFailed} photo(s) did not upload. Add them again below.</p>}

      {j.approved_quote_id !== null && !j.invoice && (
        <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
          The customer approved the quote. Create the invoice now so they can pay.
        </p>
      )}

      <StatusActions job={j} onChanged={refresh} />

      {j.invoice ? <JobInvoiceCard job={j} /> : j.status !== "cancelled" && j.status !== "collected" && <JobInvoicePanel job={j} onDone={refresh} />}

      <section className={`${card} space-y-3`} aria-labelledby="share-heading">
        <h2 id="share-heading" className="font-semibold">Customer status link</h2>
        <p className="text-sm text-brand-textMuted">The customer sees the stage and promised date only — no notes or prices.</p>
        <div className="flex flex-wrap gap-2">
          <a href={whatsappShareUrl(share, j.customer_phone)} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 font-semibold text-white">
            <MessageCircle aria-hidden className="h-4 w-4" /> Send on WhatsApp
          </a>
          <button type="button" onClick={async () => { await navigator.clipboard.writeText(j.public_url); setCopied(true); }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand-border px-4 font-semibold">
            <Copy aria-hidden className="h-4 w-4" /> {copied ? "Copied" : "Copy link"}
          </button>
        </div>
      </section>

      <section className={`${card} space-y-2`} aria-labelledby="quotes-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="quotes-heading" className="font-semibold">Quotes</h2>
          <Link href={`/dashboard/quotes/new?job=${j.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-jadeText">
            <Plus aria-hidden className="h-4 w-4" /> New quote
          </Link>
        </div>
        {j.quotes.length === 0 && <p className="text-sm text-brand-textMuted">Price the parts and labour, and the customer approves on their phone.</p>}
        <ul className="divide-y">
          {j.quotes.map((q) => (
            <li key={q.id}>
              <Link href={`/dashboard/quotes/${q.id}`} className="flex min-h-11 items-center justify-between gap-2 py-2 text-sm">
                <span>{q.number} · {formatNaira(q.total)}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${QUOTE_STATUS_STYLES[q.status]}`}>{QUOTE_STATUS_LABELS[q.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${card} space-y-2 text-sm`} aria-labelledby="customer-heading">
        <h2 id="customer-heading" className="font-semibold">Customer</h2>
        <p className="font-medium">{j.customer_name}</p>
        {j.customer_phone && <p><a className="underline" href={`tel:${j.customer_phone}`}>{j.customer_phone}</a></p>}
        {j.customer_email && <p className="break-all">{j.customer_email}</p>}
        {j.customer_previous_jobs > 0 && j.customer_phone && (
          <Link className="inline-flex min-h-11 items-center gap-1 font-semibold text-brand-jadeText" href={`/dashboard/jobs?status=all&q=${encodeURIComponent(j.customer_phone)}`}>
            <History aria-hidden className="h-4 w-4" /> {j.customer_previous_jobs} earlier job(s)
          </Link>
        )}
        {j.customer_notes && j.customer_notes.length > 0 && (
          <div>
            <p className="font-semibold">Saved notes</p>
            <ul>{j.customer_notes.map((n) => <li key={n.name}>{n.name}: {n.value}</li>)}</ul>
          </div>
        )}
      </section>

      <section className={`${card} space-y-2 text-sm`} aria-labelledby="item-heading">
        <h2 id="item-heading" className="font-semibold">Item details</h2>
        {j.identifiers.length > 0 && (
          <ul className="space-y-1">
            {j.identifiers.map((i) => (
              <li key={`${i.name}-${i.value}`} className="flex flex-wrap items-center justify-between gap-2">
                <span><span className="text-brand-textMuted">{i.name}:</span> <span className="font-medium">{i.value}</span></span>
                <Link className="inline-flex min-h-11 items-center text-xs font-semibold text-brand-jadeText"
                  href={`/dashboard/jobs?status=all&q=${encodeURIComponent(i.value)}`}>All jobs for this</Link>
              </li>
            ))}
          </ul>
        )}
        {j.complaint && <p><span className="font-semibold">Complaint:</span> {j.complaint}</p>}
        {j.condition_notes && <p><span className="font-semibold">Condition:</span> {j.condition_notes}</p>}
        <EditPlan key={j.promised_date ?? ""} job={j} onChanged={refresh} />
      </section>

      <section className={`${card} space-y-2`} aria-labelledby="photos-heading">
        <h2 id="photos-heading" className="font-semibold">Photos <span className="text-sm font-normal text-brand-textMuted">({j.photo_ids.length}/{MAX_PHOTOS})</span></h2>
        <div className="flex flex-wrap gap-3">
          {j.photo_ids.map((pid) => <Photo key={pid} jobId={j.id} photoId={pid} onDelete={() => removePhoto.mutate(pid)} />)}
          {j.photo_ids.length < MAX_PHOTOS && (
            <label className="grid h-24 w-24 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-brand-border text-xs text-brand-textMuted">
              <span className="flex flex-col items-center gap-1"><Camera aria-hidden className="h-5 w-5" />{upload.isPending ? "Uploading…" : "Add photo"}</span>
              <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={upload.isPending}
                onChange={(e) => { setPhotoError(null); if (e.target.files?.length) upload.mutate(e.target.files); e.target.value = ""; }} />
            </label>
          )}
        </div>
        {photoError && <p role="alert" className="text-sm text-red-700">{photoError}</p>}
      </section>

      <section className={`${card} space-y-3`} aria-labelledby="history-heading">
        <h2 id="history-heading" className="font-semibold">History</h2>
        <ol className="space-y-2 text-sm">
          {[...j.history].reverse().map((event, index) => (
            <li key={index} className="border-l-2 border-brand-border pl-3">
              <p className="font-medium">{event.from_status === event.status ? "Note" : event.label}</p>
              {event.note && <p className="break-words">{event.note}</p>}
              <p className="text-xs text-brand-textMuted">{lagosDateTime(event.at)}{event.by ? ` · ${event.by}` : ""}</p>
            </li>
          ))}
        </ol>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (note.trim()) addNote.mutate(); }}>
          <label className="sr-only" htmlFor="job-note">Add a note</label>
          <input id="job-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for your team"
            className="min-h-11 flex-1 rounded-xl border border-brand-border px-3" />
          <button type="submit" disabled={addNote.isPending || !note.trim()} className="min-h-11 rounded-xl border border-brand-border px-4 font-semibold disabled:opacity-50">Add</button>
        </form>
      </section>
    </div>
  );
}
