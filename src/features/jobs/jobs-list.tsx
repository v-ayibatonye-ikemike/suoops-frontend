"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CalendarClock, ClipboardList, Plus, Search } from "lucide-react";

import { getApiErrorMessage } from "@/api/errors";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";

import { jobsKeys, listJobs } from "./api";
import { JOB_FILTERS, STATUS_LABELS, STATUS_STYLES, lagosDate } from "./logic";
import type { JobStatus, JobSummary } from "./types";

export function StatusBadge({ status }: { status: JobStatus }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}>{STATUS_LABELS[status]}</span>;
}

function JobRow({ job }: { job: JobSummary }) {
  const ids = job.identifiers.slice(0, 2).map((i) => `${i.name}: ${i.value}`).join(" · ");
  return (
    <li>
      <Link href={`/dashboard/jobs/${job.id}`} className="block rounded-2xl border border-brand-border bg-white p-4 transition active:bg-slate-50">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-brand-textMuted">{job.tag}</p>
            <p className="break-words font-semibold">{job.item_description}</p>
            <p className="text-sm text-brand-textMuted">{job.customer_name}</p>
            {ids && <p className="mt-1 break-words text-xs text-brand-textMuted">{ids}</p>}
          </div>
          <StatusBadge status={job.status} />
        </div>
        {job.promised_date && (
          <p className={`mt-2 inline-flex items-center gap-1 text-xs ${job.overdue ? "font-semibold text-red-700" : "text-brand-textMuted"}`}>
            {job.overdue ? <AlertTriangle aria-hidden className="h-3.5 w-3.5" /> : <CalendarClock aria-hidden className="h-3.5 w-3.5" />}
            {job.overdue ? "Overdue: promised " : "Promised "}{lagosDate(job.promised_date)}
          </p>
        )}
      </Link>
    </li>
  );
}

export function JobsList() {
  const router = useRouter();
  const params = useSearchParams();
  const status = params?.get("status") ?? "open";
  const q = params?.get("q") ?? "";
  const [search, setSearch] = useState(q);
  const jobs = useQuery({ queryKey: jobsKeys.list(status, q), queryFn: () => listJobs(status, q) });
  const approvedWaiting = Boolean(useFeatureUsage().data?.has_approved_quote);

  const go = (next: { status?: string; q?: string }) => {
    const query = new URLSearchParams();
    const s = next.status ?? status;
    const text = next.q ?? q;
    if (s !== "open") query.set("status", s);
    if (text) query.set("q", text);
    router.replace(`/dashboard/jobs${query.size ? `?${query}` : ""}`);
  };

  const counts = jobs.data?.counts;
  const openCount = counts ? counts.received + counts.diagnosing + counts.awaiting_approval + counts.in_progress + counts.ready : null;
  const countFor = (key: string) => (key === "open" ? openCount : key === "all" ? null : counts?.[key as JobStatus] ?? null);

  return (
    <div className="space-y-4">
      {approvedWaiting && (
        <Link href="/dashboard/quotes?status=approved" className="block rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
          A customer approved a quote. Create the invoice now so they can pay →
        </Link>
      )}
      <div className="flex flex-wrap gap-2">
        <Link href="/dashboard/jobs/new" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-evergreen px-5 font-semibold text-white">
          <Plus aria-hidden className="h-4 w-4" /> New job card
        </Link>
        <Link href="/dashboard/quotes" className="inline-flex min-h-12 items-center rounded-xl border border-brand-border bg-white px-4 font-semibold">
          Quotes
        </Link>
      </div>

      <form role="search" onSubmit={(e) => { e.preventDefault(); go({ q: search.trim(), status: search.trim() ? "all" : status }); }} className="flex gap-2">
        <label className="sr-only" htmlFor="job-search">Search jobs</label>
        <input id="job-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tag, plate, IMEI, name or phone"
          className="min-h-11 flex-1 rounded-xl border border-brand-border bg-white px-3" />
        <button type="submit" className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-brand-border bg-white px-4 font-semibold">
          <Search aria-hidden className="h-4 w-4" /> Search
        </button>
      </form>
      {q && (
        <p className="text-sm">Showing jobs matching “{q}”. <button type="button" className="min-h-11 underline" onClick={() => { setSearch(""); go({ q: "", status: "open" }); }}>Clear</button></p>
      )}

      <div className="-mx-4 overflow-x-auto px-4">
        <div className="flex gap-2 pb-1" role="tablist" aria-label="Job stage">
          {JOB_FILTERS.map((filter) => {
            const count = countFor(filter.key);
            const active = filter.key === status;
            return (
              <button key={filter.key} type="button" role="tab" aria-selected={active} onClick={() => go({ status: filter.key })}
                className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium ${active ? "border-brand-evergreen bg-brand-evergreen text-white" : "border-brand-border bg-white"}`}>
                {filter.label}{count !== null && count !== undefined ? ` (${count})` : ""}
              </button>
            );
          })}
        </div>
      </div>

      {jobs.isLoading && <p className="py-10 text-center text-sm text-brand-textMuted">Loading job cards…</p>}
      {jobs.isError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{getApiErrorMessage(jobs.error, "Could not load job cards. Please refresh.")}</p>}
      {jobs.data && jobs.data.items.length === 0 && (
        <section className="rounded-2xl border border-dashed border-brand-border bg-white p-6 text-center">
          <ClipboardList aria-hidden className="mx-auto h-10 w-10 text-brand-jadeText" />
          <h2 className="mt-3 text-lg font-semibold">{q || status !== "open" ? "No job cards here" : "Log the first item a customer leaves with you"}</h2>
          <p className="mt-1 text-sm text-brand-textMuted">
            Each job gets a tag number, photos and a private link the customer can open to see its progress.
          </p>
        </section>
      )}
      {jobs.data && jobs.data.items.length > 0 && (
        <ul className="space-y-3">{jobs.data.items.map((job) => <JobRow key={job.id} job={job} />)}</ul>
      )}
      {jobs.data && jobs.data.total > jobs.data.items.length && (
        <p className="text-center text-xs text-brand-textMuted">Showing the latest {jobs.data.items.length} of {jobs.data.total}. Search to find older jobs.</p>
      )}
    </div>
  );
}
