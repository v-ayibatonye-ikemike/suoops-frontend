"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { isNicheKey } from "@/features/business-niche/niches";
import { nicheFromPath } from "@/lib/attribution";

/** Query params that indicate traffic source — must be forwarded to /register. */
export const TRACKING_KEYS = [
  "gclid",
  "fbclid",
  "ttclid",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "source",
  "ref",
] as const;

/**
 * Builds `path` with the tracking params from `params` and, for /register,
 * the niche (an explicit ?niche= on the current page wins over `niche`).
 */
export function buildTrackedHref(
  path: string,
  params: Pick<URLSearchParams, "get">,
  niche?: string | null,
): string {
  const out = new URLSearchParams();
  for (const key of TRACKING_KEYS) {
    const value = params.get(key);
    if (value) out.set(key, value);
  }
  const chosen = params.get("niche") ?? niche;
  if (isNicheKey(chosen)) out.set("niche", chosen);
  const qs = out.toString();
  return qs ? `${path}?${qs}` : path;
}

/**
 * Build a /register URL that preserves any tracking query params present on the
 * current page.  Google Ads, for example, appends `gclid` to the landing-page
 * URL — this hook makes sure it reaches the register form. On /for/<niche>
 * and /demo/<niche> pages the niche is added so it is preselected after signup.
 */
export function useRegisterHref(): string {
  return useTrackedHref("/register");
}

/** Any internal link that should keep the current page's tracking params. */
export function useTrackedHref(path: string): string {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  return useMemo(
    () => buildTrackedHref(path, searchParams, path === "/register" ? nicheFromPath(pathname) : null),
    [path, searchParams, pathname],
  );
}
