import type { ChangepointResult } from "../changepoint/bocpd";
import { bocpd } from "../changepoint/bocpd";
import { infer, type Posterior } from "../infer/posterior";
import { buildPlan } from "../planner/plan";
import { indexPlant, initialEvidence } from "../sim/plant";
import type { Assumptions, EvidenceItem, Pallet, Plant } from "../types";
import { expectedLoss, type RankContext } from "../voi/rank";

export type PolicyId = "holdAll" | "randomChecks" | "ours";

export interface CheckStep {
  actionId: string;
  at: string;
  topHypothesis: number;
}

export interface PalletDecision {
  palletId: string;
  orderId: string;
  ship: boolean;
  /** When the pallet was released to the truck. Null if it is still held at the end of the shift. */
  releasedAt: string | null;
}

export interface PolicyRun {
  policy: PolicyId;
  checks: CheckStep[];
  decisions: PalletDecision[];
  exposures: { orderId: string; p: number }[];
  /** Top hypothesis probability on the failure evidence alone. Null when this policy did not infer. */
  initialTop: number | null;
}

/** The world returns the evidence an action produced. Policies do not know how. */
export type Reveal = (actionId: string, at: string) => EvidenceItem | null;

export interface CandidateAction {
  id: string;
  durationMin: number;
}

function topHypothesis(posterior: Posterior): number {
  return posterior.hypotheses.reduce((max, hypothesis) => Math.max(max, hypothesis.probability), 0);
}

function changepointOf(plant: Plant, assumptions: Assumptions): ChangepointResult {
  return bocpd(
    plant.gauges.map((gauge) => ({ t: gauge.t, value: gauge.deviationMm })),
    assumptions.bocpdRunLength,
  );
}

function contextAt(
  plant: Plant,
  evidence: EvidenceItem[],
  assumptions: Assumptions,
  changepoint: ChangepointResult,
  cursor: number,
  cache: RankContext["cache"],
): RankContext {
  return {
    plant,
    evidence,
    assumptions,
    changepoint,
    cache,
    nowIso: new Date(cursor).toISOString(),
    minutesLeft: (orderId) => {
      const order = plant.orders.find((item) => item.id === orderId);
      return order ? (Date.parse(order.dispatchAt) - cursor) / 60000 : 0;
    },
  };
}

/**
 * Actions the ranker can offer: a retained-sample test, a record fetch, or a
 * question about a latent that is still open. Order follows the plant.
 */
export function candidateActions(plant: Plant, evidence: EvidenceItem[], assumptions: Assumptions): CandidateAction[] {
  const actions: CandidateAction[] = [];
  for (const sample of plant.samples) {
    if (evidence.some((item) => item.type === "test" && item.sampleId === sample.id)) continue;
    actions.push({ id: `test-${sample.id}`, durationMin: assumptions.testMinutes });
  }
  for (const latent of plant.latents) {
    if (evidence.some((item) => (item.type === "record" || item.type === "answer") && item.latentId === latent.id)) continue;
    actions.push({ id: `fetch-${latent.id}`, durationMin: assumptions.fetchMinutes });
    if (latent.askable) actions.push({ id: `ask-${latent.id}`, durationMin: assumptions.askMinutes });
  }
  return actions;
}

function sourceBatches(plant: Plant, pallet: Pallet): string[] {
  const index = indexPlant(plant);
  const contents = pallet.packingListMissing
    ? (pallet.contentCandidates ?? []).map((candidate) => ({ sourceId: candidate.sourceId }))
    : pallet.contents;
  const batches: string[] = [];
  for (const content of contents) {
    const rework = index.reworkById.get(content.sourceId);
    if (!rework) {
      batches.push(content.sourceId);
      continue;
    }
    if (rework.parentBatchId) batches.push(rework.parentBatchId);
    else for (const candidate of rework.parentCandidates ?? []) batches.push(candidate.batchId);
  }
  return batches;
}

/** True when a known or candidate source shares the failed batch's steel lot or its shift. */
export function sharesLotOrShift(plant: Plant, pallet: Pallet): boolean {
  const index = indexPlant(plant);
  const failed = index.batchById.get(plant.incident.failedBatchId);
  const failedRun = failed ? index.runById.get(failed.runId) : undefined;
  if (!failedRun) return true;
  return sourceBatches(plant, pallet).some((batchId) => {
    const batch = index.batchById.get(batchId);
    const run = batch ? index.runById.get(batch.runId) : undefined;
    if (!run) return false;
    return run.lotId === failedRun.lotId || run.shift === failedRun.shift;
  });
}

function decisionsFromRule(plant: Plant, hold: (pallet: Pallet) => boolean, cursor: number): PalletDecision[] {
  return plant.pallets.map((pallet) => {
    const order = plant.orders.find((item) => item.palletIds.includes(pallet.id));
    const truck = order ? Date.parse(order.dispatchAt) : Number.POSITIVE_INFINITY;
    const ship = !hold(pallet) && cursor <= truck;
    return {
      palletId: pallet.id,
      orderId: order?.id ?? "",
      ship,
      releasedAt: ship ? new Date(cursor).toISOString() : null,
    };
  });
}

function palletQty(pallet: Pallet): number {
  if (pallet.contents.length) return pallet.contents.reduce((sum, content) => sum + content.qty, 0);
  return pallet.contentCandidates?.[0]?.qty ?? 0;
}

/** Shafts the lot-or-shift rule holds. Same pallet test as `holdAll`, counted from the records on hand. */
export function conservativeHoldQty(plant: Plant): number {
  return plant.pallets.reduce((sum, pallet) => (sharesLotOrShift(plant, pallet) ? sum + palletQty(pallet) : sum), 0);
}

/** Hold every pallet that shares the failed part's lot or shift. No checks. */
export function holdAll(plant: Plant): PolicyRun {
  const cursor = Date.parse(plant.incident.detectedAt);
  return {
    policy: "holdAll",
    checks: [],
    decisions: decisionsFromRule(plant, (pallet) => sharesLotOrShift(plant, pallet), cursor),
    exposures: [],
    initialTop: null,
  };
}

interface CheckedOptions {
  policy: PolicyId;
  budget: number | null;
  next: (plant: Plant, evidence: EvidenceItem[], cursor: number, cache: RankContext["cache"], changepoint: ChangepointResult) => CandidateAction | null;
}

function runChecked(plant: Plant, assumptions: Assumptions, reveal: Reveal, options: CheckedOptions): PolicyRun {
  const evidence = initialEvidence(plant);
  const changepoint = changepointOf(plant, assumptions);
  const cache = new Map();
  let cursor = Date.parse(plant.incident.detectedAt);
  let posterior = infer(plant, evidence, assumptions, changepoint);
  const initialTop = topHypothesis(posterior);
  const checks: CheckStep[] = [];
  const catalog = plant.samples.length + plant.latents.length * 2;
  const limit = options.budget == null ? catalog : options.budget;

  while (checks.length < limit) {
    const action = options.next(plant, evidence, cursor, cache, changepoint);
    if (!action || checks.some((step) => step.actionId === action.id)) break;
    const at = new Date(cursor).toISOString();
    const outcome = reveal(action.id, at);
    if (!outcome) break;
    evidence.push(outcome);
    cursor += action.durationMin * 60_000;
    posterior = infer(plant, evidence, assumptions, changepoint);
    checks.push({ actionId: action.id, at, topHypothesis: topHypothesis(posterior) });
  }

  const choice = new Map(expectedLoss(posterior, assumptions).perOrder.map((row) => [row.orderId, row.choice]));
  return {
    policy: options.policy,
    checks,
    decisions: decisionsFromRule(plant, (pallet) => {
      const order = plant.orders.find((item) => item.palletIds.includes(pallet.id));
      return !order || choice.get(order.id) !== "ship";
    }, cursor),
    exposures: posterior.orders.map((order) => ({ orderId: order.orderId, p: order.p })),
    initialTop,
  };
}

/**
 * Follow the planner. Each step takes the root action from `buildPlan`
 * and stops when that plan is empty.
 */
export function ours(plant: Plant, assumptions: Assumptions, reveal: Reveal): PolicyRun {
  return runChecked(plant, assumptions, reveal, {
    policy: "ours",
    budget: null,
    next: (current, evidence, cursor, cache, changepoint) => {
      const plan = buildPlan(contextAt(current, evidence, assumptions, changepoint, cursor, cache));
      if (!plan.root) return null;
      return { id: plan.root.actionId, durationMin: plan.root.durationMin };
    },
  });
}

/**
 * The same number of checks `ours` used, drawn uniformly from the actions
 * still open, then the planner's hold-or-ship cost comparison.
 */
export function randomChecks(plant: Plant, assumptions: Assumptions, reveal: Reveal, count: number, rng: () => number): PolicyRun {
  return runChecked(plant, assumptions, reveal, {
    policy: "randomChecks",
    budget: count,
    next: (current, evidence) => {
      const pool = candidateActions(current, evidence, assumptions);
      if (pool.length === 0) return null;
      return pool[Math.floor(rng() * pool.length)] ?? null;
    },
  });
}
