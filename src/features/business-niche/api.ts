"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import type { FeatureUsage } from "@/features/next-steps/registry";
import { featureUsageKey } from "@/features/next-steps/use-feature-usage";

import { trackNicheChosen } from "@/lib/gtag-events";

import type { MenuTool } from "./niches";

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
      if (data.business_niche) trackNicheChosen(data.business_niche);
      queryClient.setQueryData(businessNicheKey, data);
      void queryClient.invalidateQueries({ queryKey: ["currentUser"] });
      void queryClient.invalidateQueries({ queryKey: featureUsageKey });
    },
  });
}

export type MenuToolChoices = Partial<Record<MenuTool, boolean>>;

export async function setMenuTools(menuTools: MenuToolChoices): Promise<MenuToolChoices> {
  const { data } = await apiClient.put<{ menu_tools: MenuToolChoices }>("/users/me/menu-tools", { menu_tools: menuTools });
  return data.menu_tools;
}

/** Saves the owner's menu choices and updates the menu straight away. */
export function useSetMenuTools() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setMenuTools,
    onSuccess: (menuTools) => {
      queryClient.setQueryData<FeatureUsage>(featureUsageKey, (usage) =>
        usage ? { ...usage, menu_tools: Object.keys(menuTools).length ? menuTools : null } : usage);
      void queryClient.invalidateQueries({ queryKey: featureUsageKey });
    },
  });
}
