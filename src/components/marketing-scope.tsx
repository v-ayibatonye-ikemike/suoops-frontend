"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function MarketingScope({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (!path || /^\/(?:pay|verify|dashboard\/invoices)(?:\/|$)/.test(path)) return null;
  return children;
}
