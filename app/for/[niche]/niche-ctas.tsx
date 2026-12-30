"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { RegisterLink } from "@/components/landing/register-link";
import { trackHeroCtaClick } from "@/lib/gtag-events";

const RING = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export function NicheCtas({ niche }: { niche: string }) {
  return (
    <div className="mt-7 flex flex-col gap-3 min-[400px]:flex-row min-[400px]:flex-wrap">
      <RegisterLink
        niche={niche}
        onClick={() => trackHeroCtaClick("register", niche)}
        className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-citrus px-6 py-3 font-semibold text-brand-evergreen transition-colors hover:bg-white ${RING}`}
      >
        Create your free store link <ArrowRight className="h-4 w-4" aria-hidden />
      </RegisterLink>
      <Link
        href={`/demo/${niche}`}
        onClick={() => trackHeroCtaClick("demo", niche)}
        className={`inline-flex min-h-12 items-center justify-center rounded-lg border border-white/40 px-5 py-3 font-semibold text-white transition-colors hover:bg-white/10 ${RING}`}
      >
        See a demo store
      </Link>
    </div>
  );
}
