export type FunnelStageKey =
  | "signed_up"
  | "verified"
  | "niche_chosen"
  | "store_live"
  | "first_invoice"
  | "first_paid";

export interface FunnelStage {
  key: FunnelStageKey | string;
  label: string;
  count: number;
}

export interface FunnelSource {
  source: string;
  signed_up: number;
  first_invoice: number;
  first_paid: number;
}

export interface FunnelResponse {
  window_days: number;
  stages: FunnelStage[];
  by_source: FunnelSource[];
}

export interface FunnelRow extends FunnelStage {
  /** Share of signed-up users who reached this stage (0–100). */
  pctOfSignedUp: number;
  /** Conversion from the previous stage (0–100); null for the first stage. */
  stepConversion: number | null;
}

/** Whole-number percent, safe for zero denominators. */
export function percent(part: number, whole: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return 0;
  return Math.round((Math.max(0, part) / whole) * 100);
}

export function funnelRows(stages: FunnelStage[]): FunnelRow[] {
  const signedUp = stages.find((stage) => stage.key === "signed_up")?.count ?? stages[0]?.count ?? 0;
  return stages.map((stage, index) => ({
    ...stage,
    pctOfSignedUp: percent(stage.count, signedUp),
    stepConversion: index === 0 ? null : percent(stage.count, stages[index - 1].count),
  }));
}

export function sourceRows(sources: FunnelSource[]) {
  return [...sources]
    .sort((a, b) => b.signed_up - a.signed_up)
    .map((row) => ({ ...row, paidPct: percent(row.first_paid, row.signed_up) }));
}
