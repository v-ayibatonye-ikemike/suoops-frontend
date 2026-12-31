"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, MapPin, X } from "lucide-react";

import { RegisterLink, TrackedLink } from "@/components/landing/register-link";
import { defaultItemType, storefrontCta } from "@/features/business-niche/niches";
import { naira, type DemoItem, type DemoStore } from "@/features/marketing/demo-stores";
import { trackDemoStoreView, trackHeroCtaClick } from "@/lib/gtag-events";

const WHAT_HAPPENS = {
  service: "pick a free time and send their name and phone number",
  stay: "pick check-in and check-out dates, see the full price and send their details",
  physical: "choose their options, add a date or photo if needed and send the order",
} as const;

function Explainer({ store, item, onClose }: { store: DemoStore; item: DemoItem; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-explainer-title"
        className="w-full max-w-md rounded-2xl bg-white p-5 text-brand-charcoal shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="demo-explainer-title" className="text-lg font-bold text-brand-evergreen">This is a demo, so nothing was sent</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
          <li>In a real store, your customer would tap &ldquo;{item.name}&rdquo; and {WHAT_HAPPENS[defaultItemType(store.niche)]}.</li>
          <li>You get the request in your dashboard as a draft invoice. Check it and send it.</li>
          <li>Your customer pays through the invoice, and you see who has paid.</li>
        </ol>
        <RegisterLink
          niche={store.niche}
          onClick={() => trackHeroCtaClick("register", store.niche)}
          className="mt-5 flex min-h-12 w-full items-center justify-center rounded-lg bg-brand-evergreen px-5 font-semibold text-white hover:bg-brand-teal"
        >
          Create your free store link
        </RegisterLink>
      </div>
    </div>
  );
}

export function DemoStoreView({ store }: { store: DemoStore }) {
  const [open, setOpen] = useState<DemoItem | null>(null);
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const cta = storefrontCta(store.niche);

  useEffect(() => {
    trackDemoStoreView(store.niche);
  }, [store.niche]);

  const close = useCallback(() => {
    setOpen(null);
    lastTrigger.current?.focus();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      <div role="note" className="sticky top-0 z-40 bg-brand-citrus px-4 py-2.5 text-brand-evergreen">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-sm font-semibold">This is a demo store. The business and prices are made up.</p>
          <RegisterLink
            niche={store.niche}
            onClick={() => trackHeroCtaClick("register", store.niche)}
            className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4"
          >
            Create yours free
          </RegisterLink>
        </div>
      </div>
      <header className="bg-brand-evergreen px-4 pb-5 pt-8 text-white">
        <div className="mx-auto flex max-w-5xl items-start gap-4">
          <div aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl font-bold text-brand-evergreen">
            {store.initials}
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold sm:text-3xl">
              {store.name} <span className="ml-1 rounded-full bg-white/15 px-2 py-0.5 align-middle text-xs font-semibold">Demo</span>
            </h1>
            <p className="mt-1 text-sm opacity-90">{store.tagline}</p>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-emerald-100">
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden />{store.location}</span>
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden />{store.hours}</span>
            </p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">
        {store.times && (
          <section aria-labelledby="demo-times" className="mb-4 rounded-2xl bg-white p-4 shadow-sm">
            <h2 id="demo-times" className="text-sm font-semibold text-brand-evergreen">{store.times.label}</h2>
            <ul className="mt-2 flex flex-wrap gap-2 text-sm">
              {store.times.slots.map((slot) => (
                <li key={slot} className="rounded-lg bg-brand-mint px-3 py-1.5">{slot}</li>
              ))}
            </ul>
          </section>
        )}
        <h2 className="sr-only">Items</h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {store.items.map((item) => (
            <li key={item.name} className="flex flex-col rounded-2xl bg-white p-4 shadow-sm">
              <h3 className="font-semibold text-brand-charcoal">{item.name}</h3>
              <p className="mt-0.5 text-sm text-slate-500">{item.detail}</p>
              {item.options && (
                <p className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  {item.options.map((o) => <span key={o} className="rounded-full border border-slate-200 px-2 py-0.5">{o}</span>)}
                </p>
              )}
              <div className="mt-3 flex items-center justify-between gap-3 pt-1">
                <p className="font-bold text-brand-evergreen">
                  {naira(item.price)}{item.unit && <span className="text-sm font-normal text-slate-500"> {item.unit}</span>}
                </p>
                <button
                  type="button"
                  onClick={(event) => { lastTrigger.current = event.currentTarget; setOpen(item); }}
                  className="min-h-11 rounded-lg bg-brand-evergreen px-4 text-sm font-semibold text-white hover:bg-brand-teal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
                >
                  {cta}
                </button>
              </div>
            </li>
          ))}
        </ul>
        <section aria-labelledby="demo-cta" className="mt-8 rounded-2xl bg-brand-evergreen p-6 text-center text-white">
          <h2 id="demo-cta" className="text-xl font-bold">Want a store like this?</h2>
          <p className="mt-2 text-sm text-white/80">It&apos;s free to set up. You pay ₦50–₦200 only when you send an invoice.</p>
          <RegisterLink
            niche={store.niche}
            onClick={() => trackHeroCtaClick("register", store.niche)}
            className="mt-4 inline-flex min-h-12 items-center justify-center rounded-lg bg-brand-citrus px-6 font-semibold text-brand-evergreen hover:bg-white"
          >
            Create your free store link
          </RegisterLink>
          <p className="mt-3 text-sm">
            <TrackedLink path={`/for/${store.niche}`} className="underline underline-offset-4">See how SuoOps works for this business</TrackedLink>
          </p>
        </section>
      </main>
      <footer className="mx-auto max-w-5xl px-4 pb-8 text-center text-xs text-slate-500">
        Demo store by <Link href="/" className="font-semibold text-brand-jade underline">SuoOps</Link>. Not a real business.
      </footer>
      {open && <Explainer store={store} item={open} onClose={close} />}
    </div>
  );
}
