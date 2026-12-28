"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useRegisterHref } from "@/hooks/use-tracking-params";

function InvoiceMockup() {
  return (
    <figure className="relative mx-auto w-full max-w-sm">
      <figcaption className="sr-only">Illustrative example of a SuoOps invoice</figcaption>
      <div aria-hidden className="rounded-2xl bg-white p-5 text-brand-charcoal shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-citrus font-heading font-bold text-brand-evergreen">TC</span>
            <div>
              <p className="text-sm font-semibold">Tolu&apos;s Cakes</p>
              <p className="text-xs text-slate-500">Invoice SUO-4M8D</p>
            </div>
          </div>
          <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-700">Pending</span>
        </div>
        <div className="mt-4 space-y-2 border-y border-slate-100 py-3 text-sm">
          <p className="flex justify-between"><span>Birthday cake (2 tier)</span><span>₦45,000</span></p>
          <p className="flex justify-between"><span>Cupcakes × 12</span><span>₦18,000</span></p>
          <p className="flex justify-between"><span>Delivery</span><span>₦3,500</span></p>
        </div>
        <p className="mt-3 flex justify-between font-heading text-lg font-bold"><span>Total</span><span>₦66,500</span></p>
        <span className="mt-4 block rounded-lg bg-brand-evergreen py-2.5 text-center text-sm font-semibold text-white">Send on WhatsApp</span>
      </div>
      <div aria-hidden className="absolute -bottom-6 -left-4 w-52 rounded-2xl bg-white p-4 text-brand-charcoal shadow-xl sm:-left-10">
        <p className="text-xs text-slate-500">This month</p>
        <p className="mt-1 text-sm"><span className="font-semibold text-brand-evergreen">12 paid</span> · 3 pending · 1 overdue</p>
      </div>
      <p className="mt-12 text-right text-xs text-white/60">Illustrative example</p>
    </figure>
  );
}

export function InvoiceAppHero({ businessesInvoicing }: { businessesInvoicing: number | null }) {
  const registerHref = useRegisterHref();

  return (
    <section className="overflow-hidden bg-brand-evergreen px-4 py-10 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-brand-citrus">Orders, bookings and invoices for small businesses in Nigeria</p>
          <h1 className="mt-4 font-heading text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            Take orders and bookings, send instant invoices,{" "}
            <span className="text-brand-citrus">and get paid without the endless DMs.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-white/85">
            Customers order or book from your link, a branded invoice with your logo and bank details is
            ready in seconds, and you share it on WhatsApp. Track paid, pending and overdue invoices in one
            place, and record expenses too.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href={registerHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-citrus px-6 py-3 font-semibold text-brand-evergreen transition-colors hover:bg-white"
            >
              Create your free account <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/40 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10"
            >
              See how it works
            </a>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />Free to start</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />From ₦50 per invoice, no subscription</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />No CAC needed</li>
          </ul>
          {businessesInvoicing ? (
            <p className="mt-5 text-sm font-semibold text-white">
              {businessesInvoicing.toLocaleString("en-NG")} Nigerian businesses have already sent invoices with SuoOps.
            </p>
          ) : null}
        </div>
        <InvoiceMockup />
      </div>
    </section>
  );
}
