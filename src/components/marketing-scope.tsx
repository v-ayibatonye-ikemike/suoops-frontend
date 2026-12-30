"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Customer-facing pages whose URLs carry private tokens (payment, receipts,
// order tracking, rides, tickets, invites) never load marketing tags.
const NO_TRACKING = /^\/(?:pay|verify|track|ride|ticket|group|repeat|team\/accept|payments)(?:\/|$)/;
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
