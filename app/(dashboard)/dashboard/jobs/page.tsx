"use client";

import { Suspense } from "react";

import { JobsList } from "@/features/jobs/jobs-list";

export default function JobsPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <div>
      <h1 className="text-2xl font-bold">Job cards</h1>
      <p className="text-sm text-brand-textMuted">Everything customers have left with you: what stage it is at, when you promised it, and who is on it.</p>
    </div>
    <Suspense fallback={<p className="py-8 text-center text-sm text-brand-textMuted">Loading job cards…</p>}>
      <JobsList />
    </Suspense>
  </main>;
}
