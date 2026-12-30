import { Suspense } from "react";

import { FAQ, Features, HowItWorks } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import { CTASection, Footer, Navigation } from "@/components/landing/layout";
import { LiveStores } from "@/components/landing/live-stores";
import { NicheGrid } from "@/components/landing/niche-grid";
import { Pricing } from "@/components/landing/pricing";
import { Testimonials } from "@/components/landing/testimonials";
import type { StoreDirectoryResult } from "@/features/storefront/store-directory-api";

export default function HomePage({ liveStores = null }: { liveStores?: StoreDirectoryResult | null }) {
  return (
    <div className="min-h-screen bg-brand-evergreen">
      <Suspense>
        <Navigation />
      </Suspense>
      <main id="main-content">
        <Hero />
        <NicheGrid />
        <HowItWorks />
        <LiveStores data={liveStores} />
        <Features />
        <Pricing />
        <Testimonials />
        <FAQ />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
