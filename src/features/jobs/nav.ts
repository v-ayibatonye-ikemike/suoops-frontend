import { usesJobCards } from "@/features/business-niche/niches";
import type { FeatureUsage } from "@/features/next-steps/registry";

export const JOBS_HREF = "/dashboard/jobs";
export const QUOTES_HREF = "/dashboard/quotes";
export const NEW_JOB_HREF = "/dashboard/jobs/new";

/** Repair shops (or anyone already using job cards) get Job cards as a main tab. */
export function promoteJobCards(usage: Pick<FeatureUsage, "business_niche" | "has_job_cards"> | undefined): boolean {
  return usage?.has_job_cards === true || usesJobCards(usage?.business_niche) === "primary";
}

/** Show the "New job card" shortcut in the create menu for niches that take items in. */
export function showNewJobShortcut(usage: Pick<FeatureUsage, "business_niche" | "has_job_cards"> | undefined): boolean {
  return usage?.has_job_cards === true || usesJobCards(usage?.business_niche) !== null;
}

/** Moves the Job cards entry to ``index`` when promoted; the list is otherwise unchanged. */
export function withJobCardsAt<T extends { href: string }>(items: readonly T[], promote: boolean, index: number): T[] {
  const list = [...items];
  if (!promote) return list;
  const at = list.findIndex((item) => item.href === JOBS_HREF);
  if (at < 0) return list;
  const [jobs] = list.splice(at, 1);
  list.splice(Math.min(index, list.length), 0, jobs);
  return list;
}
