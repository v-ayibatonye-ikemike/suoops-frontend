"use client";

import { useApplyPreselectedNiche } from "./use-apply-preselected-niche";

/** Mount inside authenticated layouts to apply a niche picked before signup. */
export function PreselectedNicheApplier() {
  useApplyPreselectedNiche();
  return null;
}
