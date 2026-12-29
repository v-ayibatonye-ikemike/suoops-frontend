"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@/api/client";
import { useBusinessWorkflow } from "@/features/dashboard/business-workflows";
import { useTeamRole } from "@/features/settings/use-team-role";
import { trackNextStep } from "@/lib/gtag-events";

import { NextStepCard } from "./next-step-card";
import type { FeatureUsage, NextStepTrigger, Suggestion, TriggerContext } from "./registry";
import {
  dismissForever,
  emptyState,
  markDone,
  pickForTrigger,
  recordNudge,
  snooze,
  type NextStepState,
} from "./select";
import { loadState, saveState } from "./storage";
import type { SuggestionAction } from "./suggestion-actions";
import { featureUsageKey, fetchFeatureUsage, useFeatureUsage } from "./use-feature-usage";

type Active = { suggestion: Suggestion; trigger: string; ctx: TriggerContext };

interface NextStepContextValue {
  enabled: boolean;
  usage?: FeatureUsage;
  isOwner: boolean;
  state: NextStepState;
  /** Call from a real success handler after the user finishes an action. */
  completed: (trigger: NextStepTrigger, ctx?: TriggerContext) => void;
  act: (suggestion: Suggestion, trigger: string, action: SuggestionAction) => void;
  /** Declare suggestions a component is showing, so no other surface repeats them on screen. */
  claim: (owner: string, ids: string[]) => void;
  /** Ids shown by any surface other than `owner`. */
  claimedByOthers: (owner: string) => Set<string>;
}

const NextStepContext = createContext<NextStepContextValue>({
  enabled: false,
  isOwner: false,
  state: emptyState(),
  completed: () => {},
  act: () => {},
  claim: () => {},
  claimedByOthers: () => new Set(),
});

export function useNextStep() {
  return useContext(NextStepContext);
}

/** Lets on-screen components (setup checklist, score card) register what they already show. */
export function useClaimSuggestions(owner: string, ids: string[]) {
  const { claim } = useNextStep();
  const key = ids.join(",");
  useEffect(() => {
    claim(owner, key ? key.split(",") : []);
    return () => claim(owner, []);
  }, [claim, owner, key]);
}

const POPUP = "popup";

export function NextStepProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const { activeStep } = useBusinessWorkflow();
  const role = useTeamRole();
  const isOwner = !role.loading && !role.error && role.isAdmin;
  const { data: user } = useQuery<{ id?: number }>({
    queryKey: ["currentUser"],
    queryFn: async () => (await apiClient.get<{ id?: number }>("/users/me")).data,
    staleTime: 60_000,
  });
  const userId = user?.id;
  const usage = useFeatureUsage(userId != null).data;

  const [state, setState] = useState<NextStepState>(emptyState);
  const stateRef = useRef(state);
  const [active, setActive] = useState<Active | null>(null);
  const [claims, setClaims] = useState<Record<string, string[]>>({});
  const claimsRef = useRef(claims);

  useEffect(() => {
    if (userId == null) return;
    const loaded = loadState(userId);
    stateRef.current = loaded;
    setState(loaded);
  }, [userId]);

  const update = useCallback((change: (current: NextStepState) => NextStepState) => {
    const next = change(stateRef.current);
    stateRef.current = next;
    setState(next);
    if (userId != null) saveState(userId, next);
  }, [userId]);

  const suppressed = Boolean(activeStep) || (pathname ?? "").startsWith("/dashboard/welcome");
  const live = useRef({ suppressed, isOwner, roleReady: !role.loading, userId, active });
  useEffect(() => {
    live.current = { suppressed, isOwner, roleReady: !role.loading, userId, active };
    claimsRef.current = claims;
  });

  const completed = useCallback((trigger: NextStepTrigger, ctx: TriggerContext = {}) => {
    void (async () => {
      let fresh: FeatureUsage;
      try {
        await queryClient.invalidateQueries({ queryKey: featureUsageKey, refetchType: "none" });
        fresh = await queryClient.fetchQuery({ queryKey: featureUsageKey, queryFn: fetchFeatureUsage, staleTime: 0 });
      } catch {
        return;
      }
      const current = live.current;
      if (current.suppressed || current.userId == null || !current.roleReady || current.active) return;
      const exclude = new Set(Object.values(claimsRef.current).flat());
      const now = Date.now();
      const suggestion = pickForTrigger(trigger, {
        usage: fresh, isOwner: current.isOwner, state: stateRef.current, now, ctx, exclude,
      });
      if (!suggestion) return;
      update((s) => recordNudge(s, now));
      setActive({ suggestion, trigger, ctx });
      trackNextStep("next_step_shown", { suggestion_id: suggestion.id, trigger });
    })();
  }, [queryClient, update]);

  const act = useCallback((suggestion: Suggestion, trigger: string, action: SuggestionAction) => {
    const now = Date.now();
    if (action === "click") {
      update((s) => markDone(s, suggestion.id));
      trackNextStep("next_step_clicked", { suggestion_id: suggestion.id, trigger });
    } else {
      update((s) => (action === "snooze" ? snooze(s, suggestion.id, now) : dismissForever(s, suggestion.id)));
      trackNextStep("next_step_dismissed", {
        suggestion_id: suggestion.id, trigger, dismiss_type: action === "snooze" ? "snooze" : "never",
      });
    }
    setActive((current) => (current?.suggestion.id === suggestion.id ? null : current));
  }, [update]);

  const claim = useCallback((owner: string, ids: string[]) => {
    setClaims((current) => {
      if ((current[owner] ?? []).join(",") === ids.join(",")) return current;
      const next = { ...current };
      if (ids.length) next[owner] = ids;
      else delete next[owner];
      return next;
    });
  }, []);

  const popupIds = active ? [active.suggestion.id] : [];
  const popupKey = popupIds.join(",");
  useEffect(() => {
    claim(POPUP, popupKey ? [popupKey] : []);
  }, [claim, popupKey]);

  const claimedByOthers = useCallback((owner: string) => new Set(
    Object.entries(claims).filter(([who]) => who !== owner).flatMap(([, ids]) => ids),
  ), [claims]);

  const value = useMemo<NextStepContextValue>(() => ({
    enabled: userId != null && !role.loading,
    usage,
    isOwner,
    state,
    completed,
    act,
    claim,
    claimedByOthers,
  }), [userId, role.loading, usage, isOwner, state, completed, act, claim, claimedByOthers]);

  return (
    <NextStepContext.Provider value={value}>
      {children}
      {active && !suppressed && (
        <NextStepCard
          suggestion={active.suggestion}
          usage={usage}
          ctx={active.ctx}
          onAction={(action) => act(active.suggestion, active.trigger, action)}
        />
      )}
    </NextStepContext.Provider>
  );
}
