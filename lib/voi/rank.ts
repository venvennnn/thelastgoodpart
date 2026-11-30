import type { ChangepointResult } from "../changepoint/bocpd";
import { defectRate, exposureOf, infer, type Posterior } from "../infer/posterior";
import type { Assumptions, EvidenceItem, ExposureStatus, Plant } from "../types";

export interface OutcomePreview {
  label: string;
  probability: number;
  evidence: EvidenceItem;
  /** order id → status after this outcome */
  statuses: Record<string, ExposureStatus>;
  exposures: Record<string, number>;
}

export interface RankedAction {
  id: string;
  type: "test" | "fetch" | "ask";
  title: string;
  detail: string;
  durationMin: number;
  voi: number;
  voiPerMin: number;
  ordersTouched: string[];
  lateOrders: string[];
  outcomes: OutcomePreview[];
  blocked: boolean;
}

export interface LossBreakdown {
  total: number;
  perOrder: { orderId: string; choice: "ship" | "hold"; loss: number; ship: number; hold: number }[];
}

function holdCost(qty: number, assumptions: Assumptions): number {
  return assumptions.holdCostPerUnitHour * qty * assumptions.holdHours + assumptions.truckMissPenalty;
}

function shipCost(expectedDefectives: number, assumptions: Assumptions): number {
  return expectedDefectives * assumptions.escapeCostPerDefective;
}

export function expectedLoss(posterior: Posterior, assumptions: Assumptions): LossBreakdown {
  const perOrder = posterior.orders.map((order) => {
    const ship = shipCost(order.expectedDefectives, assumptions);
    const hold = holdCost(order.qty, assumptions);
    const aboveCap = order.p > assumptions.maxShipExposure;
    const choice: "ship" | "hold" = aboveCap || hold <= ship ? "hold" : "ship";
    return { orderId: order.orderId, choice, loss: aboveCap ? hold : Math.min(ship, hold), ship, hold };
  });
  return { total: perOrder.reduce((s, o) => s + o.loss, 0), perOrder };
}

function lossByOrder(posterior: Posterior, assumptions: Assumptions): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of expectedLoss(posterior, assumptions).perOrder) map.set(row.orderId, row.loss);
  return map;
}

export interface RankContext {
  plant: Plant;
  evidence: EvidenceItem[];
  assumptions: Assumptions;
  changepoint: ChangepointResult | null;
  /** Minutes remaining until each order's truck leaves. */
  minutesLeft: (orderId: string) => number;
  nowIso?: string;
  /** Optional inference memo, shared across planner steps. */
  cache?: Map<string, Posterior>;
}

export function evidenceKey(items: EvidenceItem[]): string {
  return items
    .map((item) => {
      const copy = { ...item } as Record<string, unknown>;
      delete copy.id;
      delete copy.at;
      delete copy.rawText;
      return JSON.stringify(copy);
    })
    .join("|");
}

function cachedInfer(ctx: RankContext, evidence: EvidenceItem[]): Posterior {
  const key = evidenceKey(evidence);
  const hit = ctx.cache?.get(key);
  if (hit) return hit;
  const posterior = infer(ctx.plant, evidence, ctx.assumptions, ctx.changepoint);
  ctx.cache?.set(key, posterior);
  return posterior;
}

let evidenceSeq = 1;

function stamp(partial: { type: EvidenceItem["type"]; at?: string } & Record<string, unknown>, nowIso: string): EvidenceItem {
  const id = `ev-hyp-${evidenceSeq++}`;
  return { ...partial, id, at: partial.at ?? nowIso } as EvidenceItem;
}

export function rankActions(ctx: RankContext, posterior?: Posterior): RankedAction[] {
  const { plant, evidence, assumptions, changepoint } = ctx;
  const nowIso = ctx.nowIso ?? new Date().toISOString();
  const current = posterior ?? cachedInfer(ctx, evidence);
  const currentLoss = lossByOrder(current, assumptions);
  const actions: RankedAction[] = [];

  for (const sample of plant.samples) {
    if (evidence.some((item) => item.type === "test" && item.sampleId === sample.id)) continue;
    const batch = plant.batches.find((b) => b.id === sample.batchId);
    if (!batch) continue;
    let pPass = 0;
    current.states.forEach((state, i) => {
      const q = defectRate(plant, sample.batchId, state.hyp, assumptions);
      const pFail = assumptions.sensitivity * q + (1 - assumptions.specificity) * (1 - q);
      pPass += current.weights[i] * (1 - pFail);
    });
    const passEv = stamp({ type: "test", sampleId: sample.id, batchId: sample.batchId, pass: true }, nowIso);
    const failEv = stamp({ type: "test", sampleId: sample.id, batchId: sample.batchId, pass: false }, nowIso);
    actions.push(
      scoreAction(ctx, currentLoss, {
        id: `test-${sample.id}`,
        type: "test",
        title: sample.label,
        detail: sample.detail,
        durationMin: assumptions.testMinutes,
        outcomes: [
          { label: "If pass", probability: pPass, evidence: passEv },
          { label: "If fail", probability: 1 - pPass, evidence: failEv },
        ],
      }),
    );
  }

  for (const latent of plant.latents) {
    if (evidence.some((item) => (item.type === "answer" || item.type === "record") && item.latentId === latent.id)) continue;
    const recordOutcomes = latent.options.map((option) => {
      const probability = current.latentMarginals.find((l) => l.latentId === latent.id)?.options.find((o) => o.id === option.id)?.probability ?? option.prior;
      return {
        label: `If the record says ${option.label}`,
        probability,
        evidence: stamp({ type: "record", latentId: latent.id, optionId: option.id, recordId: latent.recordId }, nowIso),
      };
    });
    actions.push(
      scoreAction(ctx, currentLoss, {
        id: `fetch-${latent.id}`,
        type: "fetch",
        title: `Fetch the record for ${latent.label}`,
        detail: `Source ${latent.recordId}. Finding it collapses this gap.`,
        durationMin: assumptions.fetchMinutes,
        outcomes: recordOutcomes,
      }),
    );

    if (!latent.askable) continue;
    const askOutcomes = latent.options.map((option) => {
      const marginal = current.latentMarginals.find((l) => l.latentId === latent.id)?.options.find((o) => o.id === option.id)?.probability ?? option.prior;
      return {
        label: `If the answer is ${option.label}`,
        probability: marginal,
        evidence: stamp(
          { type: "answer", latentId: latent.id, optionId: option.id, reliability: assumptions.supervisorReliability },
          nowIso,
        ),
      };
    });
    actions.push(
      scoreAction(ctx, currentLoss, {
        id: `ask-${latent.id}`,
        type: "ask",
        title: `${latent.askWho}: ${latent.label}?`,
        detail: "Ask on WhatsApp, in Hindi and English. A voice note counts.",
        durationMin: assumptions.askMinutes,
        outcomes: askOutcomes,
      }),
    );
  }

  return actions.sort((a, b) => b.voiPerMin - a.voiPerMin);
}

function scoreAction(
  ctx: RankContext,
  currentLoss: Map<string, number>,
  draft: Omit<RankedAction, "voi" | "voiPerMin" | "ordersTouched" | "lateOrders" | "blocked" | "outcomes"> & {
    outcomes: { label: string; probability: number; evidence: EvidenceItem }[];
  },
): RankedAction {
  const evaluated = draft.outcomes.map((outcome) => {
    const posterior = cachedInfer(ctx, [...ctx.evidence, outcome.evidence]);
    const statuses: Record<string, ExposureStatus> = {};
    const exposures: Record<string, number> = {};
    for (const order of posterior.orders) {
      statuses[order.orderId] = order.status;
      exposures[order.orderId] = order.p;
    }
    return { ...outcome, statuses, exposures, loss: lossByOrder(posterior, ctx.assumptions) };
  });

  const probSum = evaluated.reduce((s, o) => s + o.probability, 0) || 1;
  let voi = 0;
  const touched = new Set<string>();
  const late = new Set<string>();
  for (const order of ctx.plant.orders) {
    const now = currentLoss.get(order.id) ?? 0;
    let expected = 0;
    let moves = false;
    for (const outcome of evaluated) {
      expected += (outcome.probability / probSum) * (outcome.loss.get(order.id) ?? 0);
      if ((outcome.loss.get(order.id) ?? 0) + 1e-6 < now) moves = true;
    }
    const value = Math.max(0, now - expected);
    if (ctx.minutesLeft(order.id) < draft.durationMin) {
      if (value > 0) late.add(order.id);
      continue;
    }
    voi += value;
    if (moves || value > 1) touched.add(order.id);
  }

  return {
    ...draft,
    voi,
    voiPerMin: draft.durationMin > 0 ? voi / draft.durationMin : 0,
    ordersTouched: [...touched],
    lateOrders: [...late],
    blocked: false,
    outcomes: evaluated.map((outcome) => ({
      label: outcome.label,
      probability: outcome.probability / probSum,
      evidence: outcome.evidence,
      statuses: outcome.statuses,
      exposures: outcome.exposures,
    })),
  };
}

export function previewLine(action: RankedAction): string {
  const bits = action.outcomes.slice(0, 2).map((outcome) => {
    const changed = Object.entries(outcome.statuses)
      .filter(([id, status]) => status === "clear" || status === "hold")
      .map(([id, status]) => `${id} ${status === "clear" ? "clears" : "stays held"}`)
      .slice(0, 2);
    return `${outcome.label} → ${changed.join(", ") || "scores move"}`;
  });
  return bits.join(" · ");
}

export function orderExposure(posterior: Posterior, orderId: string) {
  return exposureOf(posterior, orderId);
}
