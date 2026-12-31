"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { trackNicheChosen } from "@/lib/gtag-events";

import { businessNicheKey, getBusinessNiche, setBusinessNiche } from "./api";
import { clearPreselectedNiche, readPreselectedNiche } from "./preselect";

/**
 * Saves a niche chosen before signup once the user is signed in, unless they
 * already confirmed one. Runs at most once per mount; clears the stored key
 * after a successful save (or if it is no longer needed).
 */
export function useApplyPreselectedNiche(enabled = true) {
  const queryClient = useQueryClient();
  const started = useRef(false);

  useEffect(() => {
    if (!enabled || started.current) return;
    const niche = readPreselectedNiche();
    if (!niche) return;
    started.current = true;
    void (async () => {
      try {
        const current = await getBusinessNiche();
        if (current.business_niche_confirmed) {
          clearPreselectedNiche();
          return;
        }
        const saved = await setBusinessNiche(niche);
        trackNicheChosen(niche);
        queryClient.setQueryData(businessNicheKey, saved);
        void queryClient.invalidateQueries({ queryKey: ["currentUser"] });
        void queryClient.invalidateQueries({ queryKey: ["featureUsage"] });
        clearPreselectedNiche();
      } catch {
        // Keep the key so the next load can retry; the picker still works.
        started.current = false;
      }
    })();
  }, [enabled, queryClient]);
}
