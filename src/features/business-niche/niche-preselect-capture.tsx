"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { readLandingNiche } from "@/lib/attribution";

import { savePreselectedNiche } from "./preselect";

function Capture() {
  const niche = useSearchParams().get("niche");
  useEffect(() => {
    // An explicit ?niche= wins; otherwise use the /for or /demo page visited in this tab.
    if (!savePreselectedNiche(niche)) savePreselectedNiche(readLandingNiche());
  }, [niche]);
  return null;
}

/** Remembers the niche the visitor came for (?niche= or a niche landing page). Renders nothing. */
export function NichePreselectCapture() {
  return (
    <Suspense fallback={null}>
      <Capture />
    </Suspense>
  );
}
