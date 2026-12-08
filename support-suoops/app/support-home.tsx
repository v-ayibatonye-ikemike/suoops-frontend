"use client";

import { useState } from "react";
import Link from "next/link";
import { searchHelp } from "./help-topics";

export default function SupportHome() {
  const [query, setQuery] = useState("");
  const results = searchHelp(query);
  return (
    <main>
      <section className="bg-emerald-950 px-4 py-12 text-white sm:py-16">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-semibold tracking-wide text-emerald-200">SUOOPS HELP CENTER</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">Less searching.<br />More getting back to business.</h1>
          <p className="mt-5 max-w-2xl text-lg text-emerald-50">Find a practical next step for invoices, WhatsApp, payments and your account.</p>
          <div role="search" className="mt-8 max-w-2xl">
            <label htmlFor="help-search" className="mb-2 block font-semibold">What do you need help with?</label>
            <input id="help-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Try “charged”, “WhatsApp” or “invoice error”"
              className="w-full rounded-xl border-2 border-white bg-white px-5 py-4 text-base text-slate-950 shadow-sm placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-offset-4 focus:outline-emerald-300" />
          </div>
          <div className="mt-5 flex flex-wrap gap-3 text-sm" aria-label="Popular help topics">
            {["Charged", "WhatsApp", "Invoice error", "Login"].map((term) => <button key={term} type="button" onClick={() => setQuery(term)}
              className="rounded-full border border-emerald-400 px-4 py-2 font-semibold hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2">{term}</button>)}
          </div>
        </div>
      </section>
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
        <aside className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950" aria-label="Payment safety">
          <h2 className="font-bold">Already charged? Don&apos;t pay again.</h2>
          <p className="mt-1 text-sm">A missing wallet update needs a settlement check, not another payment. Keep the transaction reference and <Link href="/articles/troubleshooting#charged" className="font-semibold underline">follow these steps</Link>.</p>
        </aside>
        <section aria-labelledby="topics-title">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="topics-title" className="text-2xl font-bold text-slate-950">{query ? "Matching help" : "What are you trying to do?"}</h2>
            <p role="status" className="text-sm text-slate-600">{results.length} {results.length === 1 ? "guide" : "guides"}{query ? " found" : " to get started"}</p>
          </div>
          {results.length === 0 && <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-6">
            <h3 className="font-bold">No exact match yet</h3>
            <p className="mt-2">Try fewer words, or get account-aware guidance in your dashboard. We won&apos;t invent an answer.</p>
            <button type="button" onClick={() => setQuery("")} className="mt-3 font-semibold text-emerald-800 underline">Show all guides</button>
          </div>}
          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {results.map((topic) => <article key={topic.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">{topic.label}</p>
              <h3 className="mt-3 text-xl font-bold text-slate-950"><Link href={topic.href} className="hover:underline">{topic.title}</Link></h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{topic.description}</p>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer rounded py-2 font-semibold text-emerald-900 focus-visible:outline focus-visible:outline-2">Quick steps</summary>
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-slate-700">{topic.steps.map((step) => <li key={step}>{step}</li>)}</ol>
              </details>
              <Link href={topic.href} className="mt-auto pt-5 text-sm font-bold text-emerald-800 underline">Read the guide <span aria-hidden>→</span></Link>
            </article>)}
          </div>
        </section>
        <section className="grid gap-6 rounded-2xl bg-emerald-50 p-6 sm:p-8 md:grid-cols-2" aria-labelledby="human-title">
          <div><h2 id="human-title" className="text-2xl font-bold text-emerald-950">Still stuck? You&apos;re in the right place.</h2>
            <p className="mt-3 text-slate-700">Ask SuoOps for reviewed guidance and read-only account context, or send your issue to our team. Unresolved issues can be escalated with a ticket reference.</p></div>
          <div className="flex flex-col items-start justify-center gap-3">
            <a href="https://suoops.com/dashboard/support" className="rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white hover:bg-emerald-900">Ask SuoOps / My tickets</a>
            <Link href="/contact" className="py-2 font-semibold text-emerald-950 underline">Can&apos;t sign in? Contact support</Link>
            <p className="text-xs text-slate-600">Have a WEB- or BOT- reference? Include it. Never send passwords, OTPs or card details.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
