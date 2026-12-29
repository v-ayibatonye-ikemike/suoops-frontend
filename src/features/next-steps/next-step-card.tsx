"use client";

import type { KeyboardEvent } from "react";

import type { FeatureUsage, Suggestion, TriggerContext } from "./registry";
import { SuggestionActions, type SuggestionAction } from "./suggestion-actions";

/**
 * One "What's next" nudge after a completed action. It is announced politely,
 * never takes focus, sits above the mobile tab bar, and Escape means "Not now".
 */
export function NextStepCard({
  suggestion,
  usage,
  ctx,
  onAction,
}: {
  suggestion: Suggestion;
  usage: FeatureUsage | undefined;
  ctx?: TriggerContext;
  onAction: (action: SuggestionAction) => void;
}) {
  const Icon = suggestion.icon;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onAction("snooze");
    }
  };
  return (
    <aside
      aria-label="Suggested next step"
      onKeyDown={onKeyDown}
      className="fixed inset-x-3 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-40 sm:left-auto sm:right-4 sm:w-[24rem] lg:bottom-6 lg:right-6"
    >
      <div role="status" aria-live="polite" className="rounded-xl border border-brand-border bg-white p-4 shadow-lg">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-jade/10 text-brand-jadeText" aria-hidden>
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-jadeText">What&apos;s next</p>
            <p className="mt-0.5 text-sm font-semibold text-brand-text">{suggestion.title}</p>
            <p className="mt-1 text-sm leading-relaxed text-brand-textMuted">{suggestion.why}</p>
          </div>
        </div>
        <SuggestionActions suggestion={suggestion} usage={usage} ctx={ctx} onAction={onAction} />
      </div>
    </aside>
  );
}
