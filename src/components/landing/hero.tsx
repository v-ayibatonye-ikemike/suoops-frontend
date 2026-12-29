"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { useRegisterHref } from "@/hooks/use-tracking-params";

interface HeroProps {
  onWatchDemo: () => void;
}

export const SETUP_HELP_URL = "https://support.suoops.com/contact";
export const SUPPORT_EMAIL = "support@suoops.com";

/** A phone showing a buyer's view of a store link, a free-time booking and the paid invoice. Illustrative. */
function PhoneMockup() {
  return (
    <figure className="relative mx-auto w-full max-w-sm">
      <figcaption className="sr-only">Illustrative example of a SuoOps store link on a phone</figcaption>
      <div aria-hidden className="rounded-[2.5rem] border-[10px] border-brand-charcoal bg-white shadow-2xl">
        <div className="rounded-t-[1.8rem] bg-brand-evergreen px-5 pb-5 pt-6 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-citrus font-heading text-lg font-bold text-brand-evergreen">AB</span>
            <div>
              <p className="font-semibold">Ada&apos;s Beauty Studio</p>
              <p className="text-xs text-white/70">Lekki, Lagos · Open today 09:00–18:00</p>
            </div>
          </div>
        </div>
        <div className="space-y-3 p-4 text-brand-charcoal">
          {[
            { name: "Knotless braids", meta: "3 hours", price: "₦25,000", book: true },
            { name: "Gele tying", meta: "45 min", price: "₦8,000", book: true },
          ].map(item => (
            <div key={item.name} className="flex items-center justify-between rounded-xl border border-slate-100 p-3">
              <div>
                <p className="text-sm font-semibold">{item.name}</p>
                <p className="text-xs text-slate-500">{item.meta} · {item.price}</p>
              </div>
              <span className="rounded-lg bg-brand-evergreen px-3 py-1.5 text-xs font-semibold text-white">Book</span>
            </div>
          ))}
          <div className="rounded-xl bg-brand-mint p-3">
            <p className="text-xs font-semibold text-brand-evergreen">Sat 27 Dec · free times</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-xs">
              {["09:00", "10:30", "12:00", "14:30"].map((t, i) => (
                <span key={t} className={`rounded-md py-1.5 ${i === 1 ? "bg-brand-jade font-semibold text-white" : "bg-white"}`}>{t}</span>
              ))}
            </div>
          </div>
        </div>
        <div className="h-6" />
      </div>
      <div aria-hidden className="absolute -bottom-6 -left-4 w-56 rounded-2xl bg-white p-4 text-brand-charcoal shadow-xl sm:-left-10">
        <p className="text-xs text-slate-500">Invoice SUO-7K2Q · Deposit</p>
        <p className="mt-1 font-heading text-xl font-bold">₦10,000</p>
        <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-brand-mint px-2 py-1 text-xs font-semibold text-brand-evergreen">
          <CheckCircle2 className="h-3.5 w-3.5" /> Paid · balance ₦15,000
        </p>
      </div>
      <p className="mt-16 text-right text-xs text-white/60">Illustrative example</p>
    </figure>
  );
}

export function Hero({ onWatchDemo }: HeroProps) {
  const registerHref = useRegisterHref();

  return (
    <section className="overflow-hidden bg-brand-evergreen px-4 py-10 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-brand-citrus">
            For small businesses in Nigeria
          </p>
          <h1 className="mt-4 font-heading text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            Take orders and bookings, send instant invoices,{" "}
            <span className="text-brand-citrus">and get paid without the endless DMs.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-white/85">
            One link for your bio and Status. Customers choose what they want, book a free time and send
            their details. You send a branded invoice, look professional and see who has paid.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href={registerHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-citrus px-6 py-3 font-semibold text-brand-evergreen transition-colors hover:bg-white"
            >
              Create your free link <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <a
              href={SETUP_HELP_URL}
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/40 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10"
            >
              We&apos;ll set it up for you
            </a>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />Free to start</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />
              <a href="#pricing" className="inline-flex min-h-11 items-center underline underline-offset-4">From ₦50 per invoice</a>
            </li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />No CAC needed</li>
          </ul>
          <button
            type="button"
            onClick={onWatchDemo}
            className="mt-4 min-h-11 text-sm font-semibold text-brand-citrus underline underline-offset-4"
          >
            Watch the demo
          </button>
        </div>
        <PhoneMockup />
      </div>
    </section>
  );
}
