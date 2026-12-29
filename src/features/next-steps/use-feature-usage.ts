"use client";

import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/api/client";

import type { FeatureUsage } from "./registry";

export const featureUsageKey = ["featureUsage"] as const;

export async function fetchFeatureUsage(): Promise<FeatureUsage> {
  const response = await apiClient.get<FeatureUsage>("/users/me/feature-usage");
  return response.data;
}

export function useFeatureUsage(enabled = true) {
  return useQuery({
    queryKey: featureUsageKey,
    queryFn: fetchFeatureUsage,
    staleTime: 60_000,
    retry: false,
    enabled,
  });
}
