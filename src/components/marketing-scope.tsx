"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Customer-facing payment/verification pages never load marketing tags.
const NO_TRACKING = /^\/(?:pay|verify)(?:\/|$)/;
// Pages that also hide marketing UI (the cookie banner) to keep invoicing uncluttered.
const NO_MARKETING_UI = /^\/(?:pay|verify|dashboard\/invoices)(?:\/|$)/;

/**
 * `tags` scopes analytics/ads tags: they must load on merchant invoice pages,
 * where first-invoice conversions fire. `ui` scopes visible marketing UI.
 */
export function MarketingScope({ children, scope = "ui" }: { children: ReactNode; scope?: "tags" | "ui" }) {
  const path = usePathname();
  if (!path || (scope === "tags" ? NO_TRACKING : NO_MARKETING_UI).test(path)) return null;
  return children;
}
