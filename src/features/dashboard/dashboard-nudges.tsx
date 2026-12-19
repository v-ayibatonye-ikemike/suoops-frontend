"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import { MANUAL_INVOICE_MIN_FEE } from "@/constants/pricing";
import { isDismissed } from "@/lib/dismissals";

import { LowBalanceBanner } from "./low-balance-banner";

interface UserData {
  wallet_balance_kobo?: number;
}

/**
 * Pick the single most useful nudge to show right now.
 *
 * The dashboard previously stacked 5+ banners simultaneously, burying the
 * actual content. This orchestrator evaluates the user's state and renders
 * exactly one — the highest-priority one that still applies and hasn't
 * been dismissed within its TTL window.
 *
 * Activation tasks live in ActivationJourney. Only operational alerts belong
 * above invoices; feature discovery must not displace the customer's work.
 */
export function DashboardNudges() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);

  const { data: user, isLoading } = useQuery<UserData>({
    queryKey: ["currentUser"],
    queryFn: async () => {
      const response = await apiClient.get<UserData>("/users/me");
      return response.data;
    },
    staleTime: 60_000,
  });

  // Don't render anything during SSR or while user data is unknown — avoids
  // a flash of the wrong banner before priority is established.
  if (!hydrated || isLoading || !user) return null;

  const balanceKobo = user.wallet_balance_kobo ?? 0;
  // Keep discovery visible while the wallet can still fund a manual invoice.
  if (
    balanceKobo < MANUAL_INVOICE_MIN_FEE * 100 &&
    !isDismissed("low-balance-banner-dismissed", balanceKobo === 0 ? 0 : 1)
  ) {
    return <LowBalanceBanner />;
  }

  return null;
}
