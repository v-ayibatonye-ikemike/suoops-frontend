"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { QuoteForm } from "@/features/jobs/quote-form";

function NewQuote() {
  const job = Number(useSearchParams()?.get("job") ?? "");
  const jobId = Number.isInteger(job) && job > 0 ? job : undefined;
  return <>
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href={jobId ? `/dashboard/jobs/${jobId}` : "/dashboard/quotes"}>
      ← {jobId ? "Back to job" : "Quotes"}
    </Link>
    <h1 className="text-2xl font-bold">New quote</h1>
    <QuoteForm jobId={jobId} />
  </>;
}

export default function NewQuotePage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Suspense fallback={null}><NewQuote /></Suspense>
  </main>;
}
