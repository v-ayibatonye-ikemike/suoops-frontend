"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import { featureUsageKey } from "@/features/next-steps/use-feature-usage";

export interface BusinessNicheState {
  business_niche: string | null;
  business_niche_confirmed: boolean;
  business_niche_confirmed_at: string | null;
  suggested_niche: string | null;
  niches: string[];
}

export const businessNicheKey = ["businessNiche"] as const;

export async function getBusinessNiche(): Promise<BusinessNicheState> {
  const { data } = await apiClient.get<BusinessNicheState>("/users/me/niche");
  return data;
}

export async function setBusinessNiche(niche: string): Promise<BusinessNicheState> {
  const { data } = await apiClient.put<BusinessNicheState>("/users/me/niche", { niche });
  return data;
}

export function useBusinessNiche(enabled = true) {
  return useQuery({
    queryKey: businessNicheKey,
    queryFn: getBusinessNiche,
    staleTime: 5 * 60_000,
    retry: false,
    enabled,
  });
}

export function useSetBusinessNiche() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setBusinessNiche,
    onSuccess: (data) => {
      queryClient.setQueryData(businessNicheKey, data);
      void queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      void queryClient.invalidateQueries({ queryKey: featureUsageKey });
    },
  });
}
