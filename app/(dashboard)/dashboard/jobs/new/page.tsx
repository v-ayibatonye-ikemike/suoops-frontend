"use client";

import Link from "next/link";

import { JobIntakeForm } from "@/features/jobs/job-intake-form";

export default function NewJobPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/jobs">← Job cards</Link>
    <div>
      <h1 className="text-2xl font-bold">New job card</h1>
      <p className="text-sm text-brand-textMuted">Log what the customer left, its condition and photos. You get a tag number to write on it.</p>
    </div>
    <JobIntakeForm />
  </main>;
}
