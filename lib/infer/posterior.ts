import { statusOf } from "../assumptions";
import type { ChangepointResult } from "../changepoint/bocpd";
import { discretise } from "../changepoint/bocpd";
import { hoursBetween, logSumExp, weibullCdf } from "../math";
import { indexPlant, type PlantIndex } from "../sim/plant";
import type {
  Assumptions,
  EvidenceItem,
  ExposureStatus,
  LatentSpec,
  Plant,
  Run,
} from "../types";

export type HypKind = "toolWear" | "material" | "machine" | "none";

export interface Hyp {
  kind: HypKind;
  target: string;
  tau: string | null;
}

interface JointState {
  hyp: Hyp;
  /** latent id → option id */
  z: Record<string, string>;
  logPrior: number;
}

export interface HypothesisMarginal {
  kind: HypKind;
  target: string;
  label: string;
  probability: number;
}

export interface OrderExposure {
  orderId: string;
  customer: string;
  qty: number;
  p: number;
  expectedDefectives: number;
  status: ExposureStatus;
  dispatchAt: string;
  /** Batch contributions after resolving latents at the posterior mode, for the explanation. */
  sources: { batchId: string; qty: number; via?: string }[];
}

export interface TraceStep {
  label: string;
  detail: string;
  p: number;
}

export interface Posterior {
  logZ: number;
  /** Normalised joint probabilities, aligned with `states`. */
  weights: number[];
  states: JointState[];
  hypotheses: HypothesisMarginal[];
  orders: OrderExposure[];
  latentMarginals: { latentId: string; options: { id: string; label: string; probability: number }[] }[];
}

interface ResolvedSource {
  batchId: string;
  qty: number;
  via?: string;
}

function cartesian(latents: LatentSpec[]): Record<string, string>[] {
  let combos: Record<string, string>[] = [{}];
  for (const latent of latents) {
    const next: Record<string, string>[] = [];
    for (const combo of combos) {
      for (const option of latent.options) next.push({ ...combo, [latent.id]: option.id });
    }
    combos = next;
  }
  return combos;
}

function latentPrior(latents: LatentSpec[], z: Record<string, string>): number {
  let p = 1;
  for (const latent of latents) {
    const option = latent.options.find((o) => o.id === z[latent.id]);
    p *= option?.prior ?? 0;
  }
  return p;
}

function truncate(bins: { t: string; p: number }[], notBefore: number | null): { t: string; p: number }[] {
  const kept = notBefore == null ? bins : bins.filter((b) => Date.parse(b.t) >= notBefore - 60_000);
  const s = kept.reduce((a, b) => a + b.p, 0);
  if (s <= 0) return bins.length ? [{ t: bins[bins.length - 1].t, p: 1 }] : [{ t: new Date(0).toISOString(), p: 1 }];
  return kept.map((b) => ({ t: b.t, p: b.p / s }));
}

function buildStates(plant: Plant, assumptions: Assumptions, changepoint: ChangepointResult | null): JointState[] {
  const bins = changepoint ? discretise(changepoint) : [{ t: plant.incident.detectedAt, p: 1 }];
  const parts: { hyp: Hyp; weight: number }[] = [];

  for (const tool of plant.tools) {
    const until = tool.removedAt ?? plant.incident.detectedAt;
    const hours = Math.max(0, hoursBetween(tool.changedAt, until));
    const weight = Math.max(1e-4, weibullCdf(hours, assumptions.weibullK, assumptions.weibullLambdaHours));
    const toolBins =
      tool.id === "T-14" || tool.machineId === "M-3"
        ? truncate(bins, Date.parse(tool.changedAt))
        : [{ t: tool.changedAt, p: 1 }];
    for (const bin of toolBins) {
      parts.push({ hyp: { kind: "toolWear", target: tool.id, tau: bin.t }, weight: weight * bin.p });
    }
  }
  for (const lot of plant.lots) {
    parts.push({ hyp: { kind: "material", target: lot.id, tau: null }, weight: assumptions.materialRate });
  }
  for (const machine of plant.machines) {
    const machineBins = machine.id === "M-3" ? bins : [{ t: machine.lastPmAt, p: 1 }];
    for (const bin of machineBins) {
      parts.push({ hyp: { kind: "machine", target: machine.id, tau: bin.t }, weight: assumptions.machineRate * bin.p });
    }
  }
  parts.push({ hyp: { kind: "none", target: "none", tau: null }, weight: assumptions.noneRate });

  const weightSum = parts.reduce((a, p) => a + p.weight, 0) || 1;
  const combos = cartesian(plant.latents);
  const states: JointState[] = [];
  for (const part of parts) {
    for (const z of combos) {
      const zp = plant.latents.length ? latentPrior(plant.latents, z) : 1;
      states.push({ hyp: part.hyp, z, logPrior: Math.log(part.weight / weightSum) + Math.log(zp || 1e-15) });
    }
  }
  return states;
}

export function sourcesForOrder(plant: Plant, index: PlantIndex, orderId: string, z: Record<string, string>): ResolvedSource[] {
  const order = index.orderById.get(orderId);
  if (!order) return [];
  const out: ResolvedSource[] = [];
  for (const palletId of order.palletIds) {
    const pallet = index.palletById.get(palletId);
    if (!pallet) continue;
    let contents = pallet.contents;
    if (pallet.packingListMissing) {
      const latent = plant.latents.find((l) => l.kind === "palletContents" && l.subjectId === pallet.id);
      const option = latent?.options.find((o) => o.id === (latent ? z[latent.id] : ""));
      contents = option ? [{ sourceId: option.batchId, qty: option.qty }] : pallet.contentCandidates?.slice(0, 1).map((c) => ({ sourceId: c.sourceId, qty: c.qty })) ?? [];
    }
    for (const content of contents) {
      const rework = index.reworkById.get(content.sourceId);
      if (!rework) {
        out.push({ batchId: content.sourceId, qty: content.qty });
        continue;
      }
      let parent = rework.parentBatchId;
      if (!parent) {
        const latent = plant.latents.find((l) => l.kind === "reworkParent" && l.subjectId === rework.id);
        parent = latent?.options.find((o) => o.id === (latent ? z[latent.id] : ""))?.batchId ?? null;
      }
      if (parent) out.push({ batchId: parent, qty: content.qty, via: rework.id });
    }
  }
  return out;
}

function qOf(run: Run, producedAt: string, hyp: Hyp, assumptions: Assumptions): number {
  if (hyp.kind === "none") return assumptions.epsilon;
  const produced = Date.parse(producedAt);
  if (hyp.kind === "material") return run.lotId === hyp.target ? assumptions.theta : assumptions.epsilon;
  if (hyp.tau && produced < Date.parse(hyp.tau)) return assumptions.epsilon;
  if (hyp.kind === "toolWear") return run.toolId === hyp.target ? assumptions.theta : assumptions.epsilon;
  return run.machineId === hyp.target ? assumptions.theta : assumptions.epsilon;
}

function qForBatch(plant: Plant, index: PlantIndex, batchId: string, hyp: Hyp, assumptions: Assumptions): number {
  const batch = index.batchById.get(batchId);
  if (!batch) return assumptions.epsilon;
  const run = index.runById.get(batch.runId);
  if (!run) return assumptions.epsilon;
  return qOf(run, batch.producedAt, hyp, assumptions);
}

function testFailProb(q: number, assumptions: Assumptions): number {
  return assumptions.sensitivity * q + (1 - assumptions.specificity) * (1 - q);
}

function logLikelihood(plant: Plant, index: PlantIndex, state: JointState, evidence: EvidenceItem[], assumptions: Assumptions): number {
  let logP = 0;
  for (const item of evidence) {
    if (item.type === "failure") {
      logP += Math.log(Math.max(1e-15, qForBatch(plant, index, item.batchId, state.hyp, assumptions)));
    } else if (item.type === "test") {
      const q = qForBatch(plant, index, item.batchId, state.hyp, assumptions);
      const pFail = testFailProb(q, assumptions);
      logP += Math.log(Math.max(1e-15, item.pass ? 1 - pFail : pFail));
    } else if (item.type === "answer" || item.type === "record") {
      const latent = index.latentById.get(item.latentId);
      if (!latent) continue;
      const reliability = item.type === "record" ? 1 : item.reliability;
      const k = latent.options.length;
      const matches = state.z[item.latentId] === item.optionId;
      const p = matches ? reliability : (1 - reliability) / Math.max(1, k - 1);
      logP += Math.log(Math.max(1e-15, p));
    }
  }
  return logP;
}

function orderStats(
  plant: Plant,
  index: PlantIndex,
  orderId: string,
  states: JointState[],
  weights: number[],
  assumptions: Assumptions,
): { p: number; expectedDefectives: number } {
  let p = 0;
  let expected = 0;
  for (let i = 0; i < states.length; i++) {
    const w = weights[i];
    if (w < 1e-12) continue;
    const sources = sourcesForOrder(plant, index, orderId, states[i].z);
    let logNone = 0;
    let defects = 0;
    for (const source of sources) {
      const q = qForBatch(plant, index, source.batchId, states[i].hyp, assumptions);
      defects += source.qty * q;
      if (q > 0 && q < 1) logNone += source.qty * Math.log1p(-q);
      else if (q >= 1) logNone = -Infinity;
    }
    const pState = logNone === -Infinity ? 1 : -Math.expm1(logNone);
    p += w * pState;
    expected += w * defects;
  }
  return { p, expectedDefectives: expected };
}

export function infer(
  plant: Plant,
  evidence: EvidenceItem[],
  assumptions: Assumptions,
  changepoint: ChangepointResult | null,
): Posterior {
  const index = indexPlant(plant);
  const states = buildStates(plant, assumptions, changepoint);
  const logWeights = states.map((state) => state.logPrior + logLikelihood(plant, index, state, evidence, assumptions));
  const logZ = logSumExp(logWeights);
  const weights = logWeights.map((w) => Math.exp(w - logZ));

  const hypMap = new Map<string, HypothesisMarginal>();
  for (let i = 0; i < states.length; i++) {
    const hyp = states[i].hyp;
    const key = `${hyp.kind}:${hyp.target}`;
    const label =
      hyp.kind === "toolWear"
        ? `Tool ${hyp.target}`
        : hyp.kind === "material"
          ? `Material ${hyp.target}`
          : hyp.kind === "machine"
            ? `Machine ${hyp.target}`
            : "No shared cause";
    const existing = hypMap.get(key);
    if (existing) existing.probability += weights[i];
    else hypMap.set(key, { kind: hyp.kind, target: hyp.target, label, probability: weights[i] });
  }
  const hypotheses = [...hypMap.values()].sort((a, b) => b.probability - a.probability);

  const mode = weights.indexOf(Math.max(...weights));
  const orders: OrderExposure[] = plant.orders.map((order) => {
    const stats = orderStats(plant, index, order.id, states, weights, assumptions);
    return {
      orderId: order.id,
      customer: order.customer,
      qty: order.qty,
      p: stats.p,
      expectedDefectives: stats.expectedDefectives,
      status: statusOf(stats.p, assumptions),
      dispatchAt: order.dispatchAt,
      sources: sourcesForOrder(plant, index, order.id, states[mode]?.z ?? {}),
    };
  });

  const latentMarginals = plant.latents.map((latent) => ({
    latentId: latent.id,
    options: latent.options.map((option) => ({
      id: option.id,
      label: option.label,
      probability: weights.reduce((sum, w, i) => (states[i].z[latent.id] === option.id ? sum + w : sum), 0),
    })),
  }));

  return { logZ, weights, states, hypotheses, orders, latentMarginals };
}

export function exposureOf(posterior: Posterior, orderId: string): OrderExposure | undefined {
  return posterior.orders.find((o) => o.orderId === orderId);
}

export function hypothesisProbability(posterior: Posterior, kind: HypKind, target: string): number {
  return posterior.hypotheses.find((h) => h.kind === kind && h.target === target)?.probability ?? 0;
}

/** Prior → after the failure → after each later evidence item. */
export function explanationTrace(
  plant: Plant,
  evidence: EvidenceItem[],
  assumptions: Assumptions,
  changepoint: ChangepointResult | null,
  orderId: string,
): TraceStep[] {
  const steps: TraceStep[] = [];
  const prior = infer(plant, [], assumptions, changepoint);
  const order = plant.orders.find((o) => o.id === orderId);
  steps.push({
    label: "Prior",
    detail: `Before the CMM result, from the tool-life, material and machine base rates${assumptions.weibullSource === "assumed" ? " (Weibull parameters assumed)" : ""}.`,
    p: exposureOf(prior, orderId)?.p ?? 0,
  });
  const cumulative: EvidenceItem[] = [];
  for (const item of evidence) {
    cumulative.push(item);
    const posterior = infer(plant, cumulative, assumptions, changepoint);
    let detail = "Evidence updated the exposure.";
    if (item.type === "failure") {
      detail = `CMM failure on ${item.batchId} (${plant.incident.partNumber} ${plant.incident.defect}).`;
    } else if (item.type === "test") {
      const sample = plant.samples.find((s) => s.id === item.sampleId);
      detail = `${item.pass ? "Pass" : "Fail"} on ${sample?.label ?? item.sampleId}.`;
    } else if (item.type === "answer") {
      const latent = plant.latents.find((l) => l.id === item.latentId);
      const option = latent?.options.find((o) => o.id === item.optionId);
      detail = `Supervisor answer on ${latent?.label ?? item.latentId}: ${option?.label ?? item.optionId}.`;
    } else if (item.type === "record") {
      const latent = plant.latents.find((l) => l.id === item.latentId);
      const option = latent?.options.find((o) => o.id === item.optionId);
      detail = `Record found for ${latent?.label ?? item.latentId}: ${option?.label ?? item.optionId}.`;
    }
    steps.push({ label: String(steps.length).padStart(2, "0"), detail, p: exposureOf(posterior, orderId)?.p ?? 0 });
  }
  if (order && steps.length === 1) {
    steps.push({ label: "01", detail: `${order.customer} has no evidence yet.`, p: steps[0].p });
  }
  return steps;
}

export function defectRate(plant: Plant, batchId: string, hyp: Hyp, assumptions: Assumptions): number {
  return qForBatch(plant, indexPlant(plant), batchId, hyp, assumptions);
}

export function stateWeight(posterior: Posterior, index: number): number {
  return posterior.weights[index] ?? 0;
}
