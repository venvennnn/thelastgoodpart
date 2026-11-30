import { infer } from "../infer/posterior";
import type { ExposureStatus } from "../types";
import { evidenceKey, rankActions, type RankContext, type RankedAction } from "../voi/rank";

export interface PlanOutcome {
  label: string;
  probability: number;
  note: string;
  next: PlanStep | null;
}

export interface PlanStep {
  actionId: string;
  actionType: RankedAction["type"];
  title: string;
  detail: string;
  durationMin: number;
  outcomes: PlanOutcome[];
}

export interface Plan {
  root: PlanStep | null;
  /** Expected minutes along the re-ranked policy, including every branch. */
  expectedMinutes: number;
  spareMinutes: number | null;
  depth: number;
}

function noteFor(outcome: RankedAction["outcomes"][number], before: Record<string, ExposureStatus>): string {
  const changed = Object.entries(outcome.statuses).filter(([id, status]) => before[id] !== status);
  if (!changed.length) return "no status change";
  return changed.map(([id, status]) => `${id} ${status}`).join(", ");
}

function statusesNow(ctx: RankContext): Record<string, ExposureStatus> {
  const key = evidenceKey(ctx.evidence);
  let posterior = ctx.cache?.get(key);
  if (!posterior) {
    posterior = infer(ctx.plant, ctx.evidence, ctx.assumptions, ctx.changepoint);
    ctx.cache?.set(key, posterior);
  }
  return Object.fromEntries(posterior.orders.map((order) => [order.orderId, order.status]));
}

/**
 * Depth-limited lookahead. At every node the action with the highest
 * value-per-minute is taken, then each outcome is re-ranked. That is the
 * policy the root-cause page draws. It is not a full expectimax over every
 * alternative action.
 */
export function buildPlan(ctx: RankContext, depth = 3): Plan {
  const cache = ctx.cache ?? new Map();
  const root = expand({ ...ctx, cache }, depth);
  const expectedMinutes = root ? expectedTime(root) : 0;
  const remaining = ctx.plant.orders.map((order) => ctx.minutesLeft(order.id));
  const earliest = remaining.length ? Math.min(...remaining) : null;
  return {
    root,
    expectedMinutes,
    spareMinutes: earliest == null ? null : earliest - expectedMinutes,
    depth,
  };
}

function expand(ctx: RankContext, depth: number): PlanStep | null {
  if (depth <= 0) return null;
  const before = statusesNow(ctx);
  const best = rankActions(ctx).find((action) => action.voiPerMin > 0);
  if (!best) return null;
  return {
    actionId: best.id,
    actionType: best.type,
    title: best.title,
    detail: best.detail,
    durationMin: best.durationMin,
    outcomes: best.outcomes.map((outcome) => ({
      label: outcome.label,
      probability: outcome.probability,
      note: noteFor(outcome, before),
      next: expand({ ...ctx, evidence: [...ctx.evidence, outcome.evidence] }, depth - 1),
    })),
  };
}

function expectedTime(step: PlanStep): number {
  const later = step.outcomes.reduce((sum, outcome) => sum + outcome.probability * (outcome.next ? expectedTime(outcome.next) : 0), 0);
  return step.durationMin + later;
}
