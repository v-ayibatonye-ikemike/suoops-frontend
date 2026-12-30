"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

import { savePreselectedNiche } from "./preselect";

function Capture() {
  const niche = useSearchParams().get("niche");
  useEffect(() => {
    if (niche) savePreselectedNiche(niche);
  }, [niche]);
  return null;
}

/** Remembers a valid ?niche= from the register URL. Renders nothing. */
export function NichePreselectCapture() {
  return (
    <Suspense fallback={null}>
      <Capture />
    </Suspense>
  );
}
