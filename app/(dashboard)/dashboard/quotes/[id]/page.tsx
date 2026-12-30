"use client";

import { use } from "react";
import Link from "next/link";

import { QuoteDetail } from "@/features/jobs/quote-detail";

export default function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 text-brand-text">
    <Link className="inline-flex min-h-11 items-center text-brand-jadeText print:hidden" href="/dashboard/quotes">← Quotes</Link>
    <QuoteDetail id={Number(id)} />
  </main>;
}
