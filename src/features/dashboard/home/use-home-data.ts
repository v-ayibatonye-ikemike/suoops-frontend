"use client";

import { useQuery } from "@tanstack/react-query";

import { getCashPosition, getStorefrontInsights } from "@/api/analytics";
import { getOnlinePaymentsStatus, getStorefront } from "@/api/payments-storefront";
import { activeOrdersKey, getOrderSchedule, getRequests, requestKey } from "@/api/storefront-requests";
import { useInvoices } from "@/features/invoices/use-invoices";
import { useFeatureUsage } from "@/features/next-steps/use-feature-usage";
import { visibleTools } from "@/features/business-niche/menu-tools";
import { jobsKeys, listJobs, listQuotes } from "@/features/jobs/api";
import { getBoard, getDeliveries, getSettlement } from "@/features/ops/api";
import { getStayToday, staysKeys } from "@/features/stays/api";
import { lagosToday } from "@/features/stays/dates";

/**
 * Queries shared by the home sections. Keys match the full pages so a visit to
 * either side reuses the cache, and every section starts fetching on mount
 * (no section waits for another).
 */
export const RECENT_INVOICES = 5;

export function useRecentInvoices() {
  return useInvoices(0, RECENT_INVOICES);
}

export function useCashPosition() {
  return useQuery({ queryKey: ["cash-position"], queryFn: getCashPosition, refetchInterval: 60_000 });
}

export function usePendingRequests() {
  return useQuery({
    queryKey: [...requestKey, 0],
    queryFn: () => getRequests(0),
    refetchInterval: 60_000,
    retry: false,
  });
}

/** Store requests can only be invoiced by hand while online checkout is off (same rule as the inbox). */
export function useOnlinePayments(enabled: boolean) {
  return useQuery({
    queryKey: ["onlinePaymentsStatus"],
    queryFn: getOnlinePaymentsStatus,
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function useStoreStatus(enabled: boolean) {
  return useQuery({
    queryKey: ["storefrontStatus"],
    queryFn: getStorefront,
    staleTime: 60_000,
    retry: false,
    enabled,
  });
}

export function useStoreWeek(enabled: boolean) {
  return useQuery({
    queryKey: ["storefront-insights", "7d"],
    queryFn: () => getStorefrontInsights("7d", "NGN", 1),
    staleTime: 5 * 60_000,
    retry: false,
    enabled,
  });
}

export function useOrderSchedule() {
  return useQuery({ queryKey: [...activeOrdersKey, "schedule"], queryFn: getOrderSchedule, staleTime: 60_000, retry: false });
}

export function useHomeTools() {
  const usage = useFeatureUsage();
  return { usage, tools: usage.data ? visibleTools(usage.data) : null };
}

// ── Optional tools: each query runs only when its tool is in the menu ──

export function useReadyJobs(enabled: boolean) {
  return useQuery({ queryKey: jobsKeys.list("ready", ""), queryFn: () => listJobs("ready", ""), enabled, retry: false });
}

export function useApprovedQuotes(enabled: boolean) {
  return useQuery({ queryKey: jobsKeys.quotes("approved"), queryFn: () => listQuotes("approved"), enabled, retry: false });
}

export function useStaysToday(enabled: boolean) {
  const today = lagosToday();
  return useQuery({ queryKey: staysKeys.today(today), queryFn: () => getStayToday(today), enabled, retry: false });
}

export function useBoard(enabled: boolean) {
  return useQuery({ queryKey: ["ops-board", "all"], queryFn: () => getBoard("all"), enabled, retry: false });
}

export function useDeliveries(enabled: boolean) {
  return useQuery({ queryKey: ["ops-deliveries"], queryFn: getDeliveries, enabled, retry: false });
}

export function useSettlement(enabled: boolean) {
  const today = lagosToday();
  return useQuery({ queryKey: ["ops-settlement", today], queryFn: () => getSettlement(today), enabled, retry: false });
}
