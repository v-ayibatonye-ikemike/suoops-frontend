import {
  HOME_SUGGESTIONS,
  SUGGESTIONS,
  TRIGGER_SUGGESTIONS,
  type FeatureUsage,
  type NextStepTrigger,
  type Suggestion,
  type TriggerContext,
} from "./registry";
import { nicheNextSteps } from "@/features/business-niche/niches";
import { visibleTools } from "@/features/business-niche/menu-tools";

export const COOLDOWN_MS = 10 * 60 * 1000;
export const MAX_NUDGES_PER_DAY = 3;
export const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export interface NextStepState {
  /** "Don't suggest this" — never shown again. */
  dismissed: Record<string, true>;
  /** "Not now" — hidden until this epoch ms. */
  snoozedUntil: Record<string, number>;
  /** CTA clicked — treated as used. */
  done: Record<string, true>;
  /** Pop-up nudge pacing (the dashboard card is not rate limited). */
  lastNudgeAt: number;
  nudgeDay: string;
  nudgesToday: number;
}

export const emptyState = (): NextStepState => ({
  dismissed: {},
  snoozedUntil: {},
  done: {},
  lastNudgeAt: 0,
  nudgeDay: "",
  nudgesToday: 0,
});

export interface SelectionInput {
  usage: FeatureUsage;
  isOwner: boolean;
  state: NextStepState;
  now: number;
  ctx?: TriggerContext;
  /** Suggestions already visible elsewhere on screen. */
  exclude?: ReadonlySet<string>;
}

const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);

export function isAvailable(suggestion: Suggestion, input: SelectionInput): boolean {
  const { usage, isOwner, state, now, ctx = {}, exclude } = input;
  if (suggestion.ownerOnly && !isOwner) return false;
  if (state.dismissed[suggestion.id] || state.done[suggestion.id]) return false;
  if ((state.snoozedUntil[suggestion.id] ?? 0) > now) return false;
  if (exclude?.has(suggestion.id)) return false;
  if (suggestion.tool && !visibleTools(usage)[suggestion.tool]) return false;
  return suggestion.isRelevant(usage, ctx);
}

/** True when a pop-up nudge may be shown now (10-minute cooldown, 3 per day). */
export function canNudge(state: NextStepState, now: number): boolean {
  if (now - state.lastNudgeAt < COOLDOWN_MS) return false;
  return state.nudgeDay !== dayKey(now) || state.nudgesToday < MAX_NUDGES_PER_DAY;
}

export function pickForTrigger(trigger: NextStepTrigger, input: SelectionInput): Suggestion | null {
  if (!canNudge(input.state, input.now)) return null;
  const nicheFirst = trigger === "business_niche_saved" ? nicheNextSteps(input.ctx?.niche) : [];
  for (const entry of [...nicheFirst, ...(TRIGGER_SUGGESTIONS[trigger] ?? [])]) {
    const id = typeof entry === "string" ? entry : entry.id;
    if (typeof entry !== "string" && !entry.when(input.usage, input.ctx ?? {})) continue;
    const suggestion = SUGGESTIONS[id];
    if (suggestion && isAvailable(suggestion, input)) return suggestion;
  }
  return null;
}

/** Home order: the business niche's own steps first (when set), then the default order. */
export function homeOrder(niche: string | null | undefined): string[] {
  const first = nicheNextSteps(niche);
  return [...first, ...HOME_SUGGESTIONS.filter((id) => !first.includes(id))];
}

export function pickForHome(input: SelectionInput, limit = 3): Suggestion[] {
  return homeOrder(input.usage.business_niche).map((id) => SUGGESTIONS[id])
    .filter((suggestion): suggestion is Suggestion => Boolean(suggestion) && isAvailable(suggestion, input))
    .slice(0, limit);
}

export function recordNudge(state: NextStepState, now: number): NextStepState {
  const today = dayKey(now);
  return {
    ...state,
    lastNudgeAt: now,
    nudgeDay: today,
    nudgesToday: state.nudgeDay === today ? state.nudgesToday + 1 : 1,
  };
}

export function snooze(state: NextStepState, id: string, now: number): NextStepState {
  return { ...state, snoozedUntil: { ...state.snoozedUntil, [id]: now + SNOOZE_MS } };
}

export function dismissForever(state: NextStepState, id: string): NextStepState {
  return { ...state, dismissed: { ...state.dismissed, [id]: true } };
}

export function markDone(state: NextStepState, id: string): NextStepState {
  return { ...state, done: { ...state.done, [id]: true } };
}
