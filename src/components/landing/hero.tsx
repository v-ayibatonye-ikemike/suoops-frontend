"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, Receipt } from "lucide-react";
import { useRegisterHref } from "@/hooks/use-tracking-params";

interface HeroProps {
  onWatchDemo: () => void;
}

export function Hero({ onWatchDemo }: HeroProps) {
  const registerHref = useRegisterHref();

  return (
    <section className="overflow-hidden bg-brand-evergreen px-4 py-10 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-brand-citrus">
            For Nigerian shops and WhatsApp sellers
          </p>
          <h1 className="mt-4 font-heading text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            Run your business{" "}
            <span className="text-brand-citrus">like a professional.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-white/85">
            Send branded invoices, track payments, issue receipts and keep
            accurate records from your phone or WhatsApp.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-4">
            <Link
              href={registerHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-citrus px-6 py-3 font-semibold text-brand-evergreen transition-colors hover:bg-white"
            >
              Create free account <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <p className="mt-4 text-sm text-white/80">
            No monthly subscription.{" "}
            <a href="#pricing" className="underline underline-offset-4">Usage fees apply.</a>
          </p>
          <a href="#storefront" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand-citrus underline underline-offset-4">
            See how to take orders from your social bio
          </a>
          <button
            type="button"
            onClick={onWatchDemo}
            className="mt-3 min-h-11 text-sm font-semibold text-brand-citrus underline underline-offset-4"
          >
            Watch the demo
          </button>
        </div>

        <figure className="rounded-2xl border border-white/20 bg-white/5 p-4 sm:p-6">
          <figcaption className="mb-4 text-sm text-white/80">
            From first sale to the next · Illustrative example
          </figcaption>
          <div className="overflow-hidden rounded-xl bg-white text-brand-charcoal shadow-xl">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
              <Receipt className="h-6 w-6 text-brand-teal" aria-hidden />
              <span className="font-semibold">Your business, organised</span>
            </div>
            <ol className="divide-y divide-slate-100">
              {[
                { title: "Add your business details", detail: "Put your name and logo on every invoice.", label: "1" },
                { title: "Make the sale", detail: "Record an already-paid sale or create an invoice for a customer.", label: "2" },
                { title: "Keep proof of payment", detail: "Issue a receipt and see which customers still owe you.", label: "3" },
              ].map(({ title, detail, label }) => (
                <li key={label} className="flex items-start gap-3 px-5 py-5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-mint font-semibold text-brand-evergreen">{label}</span>
                  <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-1 text-sm text-brand-charcoal/75">{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-2 bg-brand-mint px-5 py-4 text-sm font-semibold text-brand-evergreen">
              <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden />
              Less searching through chats and notebooks.
            </div>
          </div>
        </figure>
      </div>
    </section>
  );
}
