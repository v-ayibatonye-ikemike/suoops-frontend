"use client";

import { Suspense } from "react";
import Link from "next/link";

import { QuotesList } from "@/features/jobs/quotes-list";

export default function QuotesPage() {
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText" href="/dashboard/jobs">← Job cards</Link>
    <div>
      <h1 className="text-2xl font-bold">Quotes</h1>
      <p className="text-sm text-brand-textMuted">Price the job first. The customer approves on their phone, then one tap turns it into an invoice.</p>
    </div>
    <Suspense fallback={null}>
      <QuotesList />
    </Suspense>
  </main>;
}
