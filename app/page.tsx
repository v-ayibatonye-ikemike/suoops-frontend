"use client";

import { useState, Suspense } from "react";
import { Hero } from "@/components/landing/hero";
import { FAQ, Features, HowItWorks, PainPoints, Professional, Trades } from "@/components/landing/features";
import { Pricing } from "@/components/landing/pricing";
import { Testimonials } from "@/components/landing/testimonials";
import {
  Navigation,
  CTASection,
  Footer,
  VideoModal,
} from "@/components/landing/layout";

export default function HomePage() {
  const [showVideoModal, setShowVideoModal] = useState(false);

  return (
    <div className="min-h-screen bg-brand-evergreen">
      <Suspense>
        <Navigation />
      </Suspense>
      <main id="main-content">
      <Suspense>
        <Hero onWatchDemo={() => setShowVideoModal(true)} />
      </Suspense>
      <Professional />
      <PainPoints />
      <HowItWorks />
      <Trades />
      <Features />
      <Testimonials />
      <Suspense>
        <Pricing />
      </Suspense>
      <FAQ />
      <Suspense>
        <CTASection />
      </Suspense>
      </main>
      <Footer />
      <VideoModal isOpen={showVideoModal} onClose={() => setShowVideoModal(false)} />
    </div>
  );
}
