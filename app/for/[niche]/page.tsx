import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2 } from "lucide-react";

import { FeatureCards, HowItWorks } from "@/components/landing/features";
import { StoreMockup } from "@/components/landing/hero";
import { CTASection, Footer, Navigation } from "@/components/landing/layout";
import { NICHES, getNiche } from "@/features/business-niche/niches";
import { demoStore } from "@/features/marketing/demo-stores";
import { nicheAudience, nicheFeatures, nicheLandingDescription, nicheLandingTitle } from "@/features/marketing/niche-marketing";
import { MANUAL_INVOICE_MAX_FEE, MANUAL_INVOICE_MIN_FEE, STOREFRONT_FEE_PERCENT } from "@/constants/pricing";
import { publicPageSeo } from "@/lib/seo";
import { NicheCtas } from "./niche-ctas";

type Props = { params: Promise<{ niche: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return NICHES.map(({ key }) => ({ niche: key }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const niche = getNiche((await params).niche);
  if (!niche) return {};
  const title = nicheLandingTitle(niche);
  const description = nicheLandingDescription(niche);
  return {
    title: { absolute: title },
    description,
    ...publicPageSeo(`/for/${niche.key}`, title, description),
  };
}

export default async function NicheLandingPage({ params }: Props) {
  const niche = getNiche((await params).niche);
  if (!niche) notFound();
  const { audience, focus } = nicheAudience(niche.key);
  const store = demoStore(niche.key)!;

  return (
    <div className="min-h-screen bg-brand-evergreen">
      <Suspense>
        <Navigation />
      </Suspense>
      <main id="main-content">
        <section aria-labelledby="niche-title" className="overflow-hidden bg-brand-evergreen px-4 pb-12 pt-8 text-white sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="text-sm font-semibold text-brand-citrus">{niche.label}</p>
              <h1 id="niche-title" className="mt-3 font-heading text-4xl font-bold leading-tight sm:text-5xl">
                SuoOps for {audience}: <span className="text-brand-citrus">{focus}.</span>
              </h1>
              <p className="mt-5 max-w-lg text-lg text-white/85">
                One store link for your bio and WhatsApp Status. Customers tap &ldquo;{niche.storefrontCta}&rdquo;, you
                send a branded invoice and get paid.
              </p>
              <ul className="mt-5 space-y-2.5">
                {niche.points.map((point) => (
                  <li key={point} className="flex gap-2.5 text-white/90">
                    <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-brand-citrus" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <NicheCtas niche={niche.key} />
              <p className="mt-4 text-sm text-white/80">
                Free to use. ₦{MANUAL_INVOICE_MIN_FEE}–₦{MANUAL_INVOICE_MAX_FEE} per invoice. Online checkout:{" "}
                {STOREFRONT_FEE_PERCENT}%, paid by your customer. <Link href="/#pricing" className="underline underline-offset-4">How fees work</Link>
              </p>
            </div>
            <figure>
              <StoreMockup store={store} />
              <figcaption className="mt-2 text-center text-xs text-white/70">
                Illustrative example · {store.name} is not a real business
              </figcaption>
            </figure>
          </div>
        </section>
        <section aria-labelledby="niche-features-title" className="bg-white px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <h2 id="niche-features-title" className="text-3xl font-bold text-brand-evergreen sm:text-4xl">
              What SuoOps does for {audience}
            </h2>
            <div className="mt-6">
              <FeatureCards features={nicheFeatures(niche.key)} />
            </div>
          </div>
        </section>
        <HowItWorks />
        <section aria-labelledby="other-niches-title" className="bg-brand-mint px-4 py-10 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <h2 id="other-niches-title" className="text-xl font-bold text-brand-evergreen">Run something else?</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {NICHES.filter((n) => n.key !== niche.key).map((n) => (
                <li key={n.key}>
                  <Link href={`/for/${n.key}`} className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-semibold text-brand-evergreen hover:underline">
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <CTASection niche={niche.key} />
      </main>
      <Footer />
    </div>
  );
}
