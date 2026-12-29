"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lightbulb } from "lucide-react";

import { apiClient } from "@/api/client";
import { getNextActivationAction, type ActivationState } from "@/features/dashboard/activation-journey";
import { trackNextStep } from "@/lib/gtag-events";

import { useClaimSuggestions, useNextStep } from "./next-step-provider";
import { pickForHome } from "./select";
import { SuggestionActions } from "./suggestion-actions";

const OWNER = "home";
const TRIGGER = "dashboard_home";

/**
 * "Next steps for your business": the top three suggestions from the central
 * registry that this business is not using yet. Waits until first-run setup
 * (ActivationJourney) is finished so new users see one checklist at a time.
 */
export function NextStepsHomeCard() {
  const { enabled, usage, isOwner, state, act, claimedByOthers } = useNextStep();
  const activation = useQuery<ActivationState>({
    queryKey: ["activationState"],
    queryFn: async () => (await apiClient.get<ActivationState>("/users/me/activation-state")).data,
    staleTime: 60_000,
    retry: false,
    enabled: enabled && isOwner,
  });
  const setupPending = isOwner && (!activation.data || getNextActivationAction(activation.data, true) !== null);

  const suggestions = enabled && usage && !setupPending
    ? pickForHome({ usage, isOwner, state, now: Date.now(), exclude: claimedByOthers(OWNER) })
    : [];
  const ids = suggestions.map((suggestion) => suggestion.id);
  useClaimSuggestions(OWNER, ids);

  const announced = useRef(new Set<string>());
  const idsKey = ids.join(",");
  useEffect(() => {
    for (const id of idsKey ? idsKey.split(",") : []) {
      if (announced.current.has(id)) continue;
      announced.current.add(id);
      trackNextStep("next_step_shown", { suggestion_id: id, trigger: TRIGGER });
    }
  }, [idsKey]);

  if (!suggestions.length) return null;

  return (
    <section aria-labelledby="next-steps-title" className="mt-4 rounded-xl border border-brand-border bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-4 w-4 text-brand-jadeText" aria-hidden />
        <h2 id="next-steps-title" className="text-sm font-semibold text-brand-text">Next steps for your business</h2>
      </div>
      <ul className="mt-3 divide-y divide-brand-border">
        {suggestions.map((suggestion) => {
          const Icon = suggestion.icon;
          return (
            <li key={suggestion.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-jade/10 text-brand-jadeText" aria-hidden>
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-brand-text">{suggestion.title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-brand-textMuted">{suggestion.why}</p>
                </div>
              </div>
              <div className="sm:pl-11">
                <SuggestionActions suggestion={suggestion} usage={usage} onAction={(action) => act(suggestion, TRIGGER, action)} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

