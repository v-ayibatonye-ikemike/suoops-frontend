"use client";

import { Suspense, use } from "react";
import Link from "next/link";

import { JobDetail } from "@/features/jobs/job-detail";

export default function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/jobs">← Job cards</Link>
    <Suspense fallback={null}>
      <JobDetail id={Number(id)} />
    </Suspense>
  </main>;
}
