"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { NICHES } from "@/features/business-niche/niches";
import { trackNicheTileClick } from "@/lib/gtag-events";

/** "What do you run?" tiles, one per niche, linking to /for/<key>. */
export function NicheGrid() {
  return (
    <section id="for-your-business" aria-labelledby="niche-grid-title" className="scroll-mt-20 bg-brand-mint px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="niche-grid-title" className="text-3xl font-bold text-brand-evergreen sm:text-4xl">What do you run?</h2>
        <p className="mt-2 text-lg text-brand-charcoal/80">Pick your business to see how SuoOps works for you.</p>
        <ul className="mt-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-3">
          {NICHES.map(({ key, label, description, icon: Icon }) => (
            <li key={key}>
              <Link
                href={`/for/${key}`}
                onClick={() => trackNicheTileClick(key)}
                className="flex h-full min-h-16 items-center gap-3 rounded-xl bg-white p-4 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-evergreen"
              >
                <Icon aria-hidden className="h-6 w-6 shrink-0 text-brand-teal" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-brand-evergreen">{label}</span>
                  <span className="block text-sm text-brand-charcoal/70">{description}</span>
                </span>
                <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-brand-charcoal/40" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
