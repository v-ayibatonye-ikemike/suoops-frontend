import type { Metadata } from "next";

import { getConfig } from "@/lib/config";
import { PoweredByLink } from "@/components/powered-by-link";
import { fetchPublicJob } from "@/features/jobs/api";
import { lagosDate, lagosDateTime } from "@/features/jobs/logic";
import type { PublicJob } from "@/features/jobs/types";

type RouteProps = { params: Promise<{ token: string }> };

export const metadata: Metadata = { title: "Job status", robots: { index: false, follow: false } };

export default async function PublicJobPage({ params }: RouteProps) {
  const { token } = await params;
  let job: PublicJob | null = null;
  let errored = false;
  try {
    job = await fetchPublicJob(getConfig().apiBaseUrl, token);
  } catch {
    errored = true;
  }
  if (!job) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">{errored ? "Couldn’t load your job" : "Job not found"}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {errored ? "Check your connection and refresh this page." : "Check that you opened the full link the business sent you."}
        </p>
      </main>
    );
  }
  const name = job.store.name || "Business";
  const done = job.status === "collected" || job.status === "cancelled";
  return (
    <main className="mx-auto min-h-screen max-w-md px-4 py-8 text-slate-900">
      <header className="flex items-center gap-3">
        {job.store.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={job.store.logo_url} alt="" className="h-12 w-12 rounded-xl border object-contain" />
        ) : (
          <div className="grid h-12 w-12 place-items-center rounded-xl bg-slate-900 text-lg font-bold text-white">{name[0]?.toUpperCase()}</div>
        )}
        <div className="min-w-0">
          <p className="break-words font-semibold">{name}</p>
          <p className="text-xs text-slate-500">Job {job.tag}</p>
        </div>
      </header>

      <section aria-labelledby="stage" className="mt-6 rounded-2xl border p-5">
        <p className="text-sm text-slate-600 break-words">{job.item_description}{job.item_count ? ` · ${job.item_count} item(s)` : ""}</p>
        <h1 id="stage" className="mt-1 text-2xl font-bold">{job.status_label}</h1>
        {job.status === "ready" && <p className="mt-2 text-sm">You can come and collect it. Bring your tag number: <strong>{job.tag}</strong></p>}
        {job.promised_date && !done && <p className="mt-2 text-sm">Expected by {lagosDate(job.promised_date)}</p>}
        {job.quote_url && (
          <a href={job.quote_url} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 font-semibold text-white">
            {job.status === "awaiting_approval" ? "See the price and approve" : "View the quote"}
          </a>
        )}
      </section>

      {job.steps.length > 0 && (
        <ol className="mt-6 space-y-3" aria-label="Job progress">
          {job.steps.map(step => (
            <li key={step.key} className="flex items-center gap-3 text-sm">
              <span aria-hidden className={`grid h-6 w-6 place-items-center rounded-full text-xs ${step.done ? "bg-emerald-600 text-white" : "border border-slate-300"}`}>
                {step.done ? "✓" : ""}
              </span>
              <span className={step.done ? "font-medium" : "text-slate-500"}>
                {step.label}<span className="sr-only">{step.done ? " (done)" : " (not yet)"}</span>
              </span>
            </li>
          ))}
        </ol>
      )}

      {job.history.length > 0 && (
        <section aria-labelledby="updates" className="mt-6 border-t pt-4 text-sm">
          <h2 id="updates" className="font-semibold">Updates</h2>
          <ul className="mt-2 space-y-1">
            {[...job.history].reverse().map((event, index) => (
              <li key={index} className="flex justify-between gap-3"><span>{event.label}</span><span className="text-slate-500">{lagosDateTime(event.at)}</span></li>
            ))}
          </ul>
        </section>
      )}

      {job.store.whatsapp_url && (
        <div className="mt-6">
          <a className="inline-flex min-h-11 items-center font-semibold underline" href={job.store.whatsapp_url}>Message {name}</a>
        </div>
      )}
      <PoweredByLink surface="job" className="mt-8" />
    </main>
  );
}
