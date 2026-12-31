"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/api/client";

import { useOnboardingCompletion } from "./onboarding-state";

export { onboardingCompleteKey } from "./onboarding-state";

interface InvoiceQuota {
  invoice_balance: number;
  total_invoices: number;
}

interface CurrentUser {
  id: number;
}

/**
 * NewUserOnboarding — gate that redirects brand-new users (0 invoices,
 * onboarding not completed) to the standalone `/dashboard/welcome` page.
 *
 * Completion comes from the server (`onboarding_completed_at`) with the
 * per-user localStorage flag as cache/fallback, so a new device does not
 * show welcome again. Not mounted on the dashboard (it is dashboard-first);
 * new signups are sent to welcome once by the register form.
 */
export function NewUserOnboarding({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const { data: quota, isLoading: quotaLoading } = useQuery<InvoiceQuota>({
    queryKey: ["invoice-quota"],
    queryFn: async () => (await apiClient.get<InvoiceQuota>("/invoices/quota")).data,
    staleTime: 60_000,
  });

  const { data: user } = useQuery<CurrentUser>({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<CurrentUser>("/users/me")).data,
    staleTime: 5 * 60 * 1000,
  });
  const onboarding = useOnboardingCompletion(user?.id);

  const hasInvoices = !!quota && quota.total_invoices > 0;

  useEffect(() => {
    if (quotaLoading || hasInvoices) return;
    if (onboarding.status === "incomplete") router.replace("/dashboard/welcome");
  }, [quotaLoading, hasInvoices, onboarding.status, router]);

  return <>{children}</>;
}
