import type { BoardPayment, BoardStage, DueBucket, SettlementFlag } from "./types";

export const STAGES: readonly BoardStage[] = ["todo", "in_progress", "ready", "done"];

export const STAGE_LABEL: Record<BoardStage, string> = {
  todo: "To do",
  in_progress: "In progress",
  ready: "Ready",
  done: "Done",
};

export const BUCKETS: readonly DueBucket[] = ["overdue", "today", "tomorrow", "this_week", "later", "no_date"];

export const BUCKET_LABEL: Record<DueBucket, string> = {
  overdue: "Overdue",
  today: "Today",
  tomorrow: "Tomorrow",
  this_week: "This week",
  later: "Later",
  no_date: "No date yet",
};

export const PAYMENT_LABEL: Record<BoardPayment, { text: string; tone: string }> = {
  paid: { text: "Paid", tone: "bg-emerald-50 text-emerald-900" },
  deposit_paid: { text: "Deposit paid", tone: "bg-sky-50 text-sky-900" },
  part_paid: { text: "Part paid", tone: "bg-sky-50 text-sky-900" },
  unpaid: { text: "Not paid", tone: "bg-amber-50 text-amber-900" },
  not_invoiced: { text: "No invoice yet", tone: "bg-slate-100 text-slate-700" },
  merchant: { text: "Merchant job", tone: "bg-violet-50 text-violet-900" },
};

export const FLAG_LABEL: Record<SettlementFlag, string> = {
  short: "Collected less than expected",
  over: "Collected more than expected",
  cash_with_rider: "Cash still with rider",
  handed_over_more: "Handed over more than collected",
  not_delivered: "Some deliveries not done yet",
};

/** "Due in 2 days", "Due today", "1 day late". */
export function dueText(daysLeft: number | null): string {
  if (daysLeft === null) return "No due date";
  if (daysLeft < 0) return `${-daysLeft} day${daysLeft === -1 ? "" : "s"} late`;
  if (daysLeft === 0) return "Due today";
  if (daysLeft === 1) return "Due tomorrow";
  return `Due in ${daysLeft} days`;
}

/** Today's date in Lagos as YYYY-MM-DD. */
export function lagosToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now);
}
