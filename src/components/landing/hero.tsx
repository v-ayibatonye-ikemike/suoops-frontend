"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, CheckCircle2 } from "lucide-react";

import { storefrontCta } from "@/features/business-niche/niches";
import { HERO_NICHES, demoStore, naira, type DemoStore } from "@/features/marketing/demo-stores";
import { trackHeroCtaClick, trackNicheTabChange } from "@/lib/gtag-events";
import { RegisterLink } from "./register-link";


/** Buyer's view of a store link plus the invoice the business sends. */
export function StoreMockup({ store }: { store: DemoStore }) {
  const cta = storefrontCta(store.niche);
  const { invoice } = store;
  const balance = invoice.total - invoice.paid;
  return (
    <div className="relative mx-auto w-full max-w-[20rem] pb-10 sm:max-w-sm">
      <div className="rounded-[2.25rem] border-[8px] border-brand-charcoal bg-white text-left shadow-2xl">
        <div className="rounded-t-[1.7rem] bg-brand-evergreen px-4 pb-4 pt-5 text-white">
          <div className="flex items-center gap-3">
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-citrus font-heading font-bold text-brand-evergreen">
              {store.initials}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{store.name}</p>
              <p className="truncate text-xs text-white/70">{store.location}</p>
            </div>
          </div>
        </div>
        <ul className="space-y-2 p-3 text-brand-charcoal">
          {store.items.slice(0, 2).map((item) => (
            <li key={item.name} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                <p className="truncate text-xs text-slate-500">
                  {naira(item.price)}{item.unit ? ` ${item.unit}` : ""} · {item.detail}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-brand-evergreen px-2.5 py-1.5 text-xs font-semibold text-white">{cta}</span>
            </li>
          ))}
          {store.times && (
            <li className="rounded-xl bg-brand-mint p-2.5">
              <p className="text-xs font-semibold text-brand-evergreen">{store.times.label}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {store.times.slots.map((slot, i) => (
                  <span key={slot} className={`rounded-md px-2 py-1 ${i === 1 ? "bg-brand-jade font-semibold text-white" : "bg-white"}`}>{slot}</span>
                ))}
              </div>
            </li>
          )}
        </ul>
        <div className="h-4" />
      </div>
      <div className="absolute -bottom-2 -left-2 w-56 rounded-2xl bg-white p-3.5 text-left text-brand-charcoal shadow-xl sm:-left-8">
        <p className="text-xs text-slate-500">
          Invoice {invoice.number} · {balance > 0 ? "Deposit" : "Paid"}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-500">{invoice.item}</p>
        <p className="mt-1 font-heading text-xl font-bold">{naira(balance > 0 ? invoice.paid : invoice.total)}</p>
        <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-brand-mint px-2 py-1 text-xs font-semibold text-brand-evergreen">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
          {balance > 0 ? `Deposit paid · balance ${naira(balance)}` : "Paid in full"}
        </p>
      </div>
    </div>
  );
}

function NicheTabs({ active, onChange }: { active: string; onChange: (key: string) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = HERO_NICHES.length - 1;
    const keys: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onChange(HERO_NICHES[next].key);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label="Choose a business type" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1 sm:flex-wrap sm:justify-center">
      {HERO_NICHES.map(({ key, tab }, index) => {
        const selected = key === active;
        return (
          <button
            key={key}
            ref={(el) => { refs.current[index] = el; }}
            type="button"
            role="tab"
            id={`hero-tab-${key}`}
            aria-selected={selected}
            aria-controls="hero-tabpanel"
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(key)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold motion-safe:transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-citrus ${
              selected ? "bg-brand-citrus text-brand-evergreen" : "bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );
}

const FOCUS_RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export function Hero() {
  const [active, setActive] = useState(HERO_NICHES[0].key);
  const store = demoStore(active)!;
  const change = (key: string) => {
    if (key === active) return;
    setActive(key);
    trackNicheTabChange(key);
  };

  return (
    <section aria-labelledby="hero-title" className="overflow-hidden bg-brand-evergreen px-4 pb-12 pt-8 text-white sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-brand-citrus">For small businesses in Nigeria</p>
          <h1 id="hero-title" className="mt-3 font-heading text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            One link to take orders and bookings, <span className="text-brand-citrus">and get paid.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-white/85">
            Share your link in your bio and on WhatsApp Status. Customers choose what they want and order or book.
            You send a branded invoice and get paid.
          </p>
          <div className="mt-7 flex flex-col gap-3 min-[400px]:flex-row min-[400px]:flex-wrap">
            <RegisterLink
              onClick={() => trackHeroCtaClick("register")}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-citrus px-6 py-3 font-semibold text-brand-evergreen transition-colors hover:bg-white ${FOCUS_RING}`}
            >
              Create your free store link <ArrowRight className="h-4 w-4" aria-hidden />
            </RegisterLink>
            <Link
              href={`/demo/${active}`}
              onClick={() => trackHeroCtaClick("demo", active)}
              className={`inline-flex min-h-12 items-center justify-center rounded-lg border border-white/40 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10 ${FOCUS_RING}`}
            >
              See a live store
            </Link>
          </div>
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/80">
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />Free to use</li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />
              <a href="#pricing" className="-my-3 inline-block py-3 underline decoration-white/40 underline-offset-4">₦50–₦200 per invoice</a>
            </li>
            <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-citrus" aria-hidden />No CAC needed</li>
          </ul>
        </div>
        <div>
          <NicheTabs active={active} onChange={change} />
          <div id="hero-tabpanel" role="tabpanel" aria-labelledby={`hero-tab-${active}`} className="mt-4">
            <figure>
              <StoreMockup store={store} />
              <figcaption className="mt-2 text-center text-xs text-white/70">
                <span>Illustrative example</span> · {store.name} is not a real business
              </figcaption>
            </figure>
          </div>
        </div>
      </div>
    </section>
  );
}
