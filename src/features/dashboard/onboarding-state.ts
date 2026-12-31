"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/api/client";

/**
 * Onboarding (the post-signup welcome screen) completion.
 *
 * The server's `onboarding_completed_at` (on GET /users/me/activation-state)
 * is the source of truth so a new device does not show welcome again.
 * localStorage is a per-user cache and the fallback while the API does not
 * return the field yet.
 */

/** Per-user key so a fresh signup never inherits another account's flag. */
export function onboardingCompleteKey(userId: number): string {
  return `onboarding-complete:${userId}`;
}

export function readLocalOnboardingComplete(userId: number | null | undefined): boolean {
  if (!userId || typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(onboardingCompleteKey(userId)) === "true";
  } catch {
    return false;
  }
}

function writeLocalOnboardingComplete(userId: number) {
  try {
    window.localStorage.setItem(onboardingCompleteKey(userId), "true");
    window.localStorage.setItem("plan-chosen", "true");
  } catch {
    // non-fatal
  }
}

export interface OnboardingResolution {
  complete: boolean;
  /** Finished on this device before the server knew: tell the server. */
  needsServerBackfill: boolean;
  /** Server says finished: refresh this device's cache. */
  needsLocalCache: boolean;
}

/**
 * `serverCompletedAt`: a timestamp (done), null (server says not done) or
 * undefined (field missing: older API, so only the local flag counts).
 */
export function resolveOnboarding(
  serverCompletedAt: string | null | undefined,
  localComplete: boolean,
): OnboardingResolution {
  const server = typeof serverCompletedAt === "string" && serverCompletedAt.length > 0;
  return {
    complete: server || localComplete,
    needsServerBackfill: serverCompletedAt === null && localComplete,
    needsLocalCache: server && !localComplete,
  };
}

/** Marks onboarding done locally and on the server. Never throws. */
export async function completeOnboarding(userId: number | null | undefined): Promise<string | null> {
  if (userId) writeLocalOnboardingComplete(userId);
  try {
    const { data } = await apiClient.post<{ onboarding_completed_at: string }>("/users/me/onboarding/complete");
    return data?.onboarding_completed_at ?? null;
  } catch {
    // Older API (404) or offline: the local flag still prevents a repeat.
    return null;
  }
}

type OnboardingFields = { onboarding_completed_at?: string | null };

export type OnboardingStatus = "loading" | "complete" | "incomplete";

/**
 * Onboarding status for the signed-in user plus a `markComplete` action.
 * Shares the activation-state query with the dashboard card.
 */
export function useOnboardingCompletion(userId: number | null | undefined) {
  const queryClient = useQueryClient();
  const activation = useQuery<OnboardingFields>({
    queryKey: ["activationState"],
    queryFn: async () => (await apiClient.get<OnboardingFields>("/users/me/activation-state")).data,
    staleTime: 60_000,
    retry: false,
    enabled: Boolean(userId),
  });
  const [localComplete, setLocalComplete] = useState(false);
  useEffect(() => setLocalComplete(readLocalOnboardingComplete(userId)), [userId]);

  const serverValue = activation.isError ? undefined : activation.data?.onboarding_completed_at;
  const resolution = resolveOnboarding(serverValue, localComplete);
  const synced = useRef(false);

  useEffect(() => {
    if (!userId || synced.current || activation.isLoading) return;
    if (resolution.needsLocalCache) {
      synced.current = true;
      writeLocalOnboardingComplete(userId);
    } else if (resolution.needsServerBackfill) {
      synced.current = true;
      void completeOnboarding(userId);
    }
  }, [userId, activation.isLoading, resolution.needsLocalCache, resolution.needsServerBackfill]);

  const markComplete = useCallback(async () => {
    setLocalComplete(true);
    const at = await completeOnboarding(userId);
    if (at) {
      queryClient.setQueryData<OnboardingFields>(["activationState"], (old) => old ? { ...old, onboarding_completed_at: at } : old);
    }
  }, [userId, queryClient]);

  const status: OnboardingStatus = !userId || (activation.isLoading && !localComplete)
    ? "loading"
    : resolution.complete ? "complete" : "incomplete";

  return { status, markComplete };
}
