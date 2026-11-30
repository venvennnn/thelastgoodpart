import { mulberry32 } from "../math";
import { indexPlant, initialEvidence, createPlant, type FaultSpec } from "../sim/plant";
import type { Assumptions, Batch, EvidenceItem, GroundTruth, Pallet, Plant, PlantBundle, Run } from "../types";
import { DEFAULT_ASSUMPTIONS } from "../assumptions";
import {
  holdAll,
  ours,
  randomChecks,
  type CheckStep,
  type PalletDecision,
  type PolicyId,
  type PolicyRun,
  type Reveal,
} from "./policies";

export const FAULTS: FaultSpec[] = [
  { type: "toolWear", target: "T-14", startTime: "2026-03-18T11:40:00.000Z" },
  { type: "material", target: "SL-2291", startTime: "2026-03-18T05:40:00.000Z" },
  { type: "machine", target: "M-3", startTime: "2026-03-18T11:00:00.000Z" },
];

export const GAP_RATES = [0.1, 0.3, 0.5] as const;

export interface IncidentScore {
  policy: PolicyId;
  goodUnitHoursHeld: number;
  /** Minutes from detection until every pallet is ship-or-hold, or null when a truck left first. */
  minutesToDecide: number | null;
  escapedDefects: number;
  ordersOnTimePct: number;
  brier: number | null;
  checks: number;
  heldQty: number;
  shippedQty: number;
  heldExposedQty: number;
  heldGoodQty: number;
  onTimeOrders: number;
}

export interface PolicyMetrics {
  name: string;
  goodUnitHours: number;
  actions: number;
  escapedDefectives: number;
  ordersOnTime: number;
  heldQty: number;
  shippedQty: number;
  heldExposedQty: number;
  heldGoodQty: number;
}

export interface Interval {
  mean: number;
  lo: number;
  hi: number;
}

export interface DecisionSummary {
  mean: number | null;
  lo: number | null;
  hi: number | null;
  decided: number;
  notBeforeTruck: number;
}

export interface PolicySummary {
  goodUnitHoursHeld: Interval;
  minutesToDecide: DecisionSummary;
  escapedDefects: Interval;
  ordersOnTimePct: Interval;
  brier: Interval | null;
}

export interface ReliabilityBin {
  pMean: number;
  freq: number;
  count: number;
}

export interface TradeoffPoint {
  threshold: number;
  goodUnitHoursHeld: number;
  escapedDefects: number;
}

export interface BenchmarkFile {
  generatedAt: string;
  nIncidents: number;
  seeds: number[];
  config: Record<string, unknown>;
  results: Record<PolicyId, PolicySummary>;
  reliability: ReliabilityBin[];
  /** Reliability of ours on orders whose exposure is strictly between 0.05 and 0.95. */
  reliabilityMid?: ReliabilityBin[];
  brierMid?: number | null;
  hard?: {
    nIncidents: number;
    results: Record<PolicyId, PolicySummary>;
    tradeoff: { randomChecks: TradeoffPoint[]; ours: TradeoffPoint[] };
    curve?: string;
    operatingPoint?: string;
    zeroEscape?: Record<PolicyId, Interval>;
    reductionVsHoldAll?: { randomChecks: Interval; ours: Interval };
    reductionVsRandom?: Interval;
    brierMid?: number | null;
    reliability?: ReliabilityBin[];
    reliabilityMid?: ReliabilityBin[];
  };
  tradeoff?: { randomChecks: TradeoffPoint[]; ours: TradeoffPoint[] };
  curve?: string;
  operatingPoint?: string;
  zeroEscape?: Record<PolicyId, Interval>;
  reductionVsHoldAll?: { randomChecks: Interval; ours: Interval };
  reductionVsRandom?: Interval;
  label: "Simulated plant";
}

/** One benchmark incident. Fault type and gap rate are fixed by the seed, not drawn again inside a policy. */
export function benchmarkIncident(seed: number, scenario: "standard" | "hard" = "standard"): PlantBundle {
  const index = seed - 1;
  const fault = FAULTS[index % FAULTS.length];
  const gap = GAP_RATES[Math.floor((index % (FAULTS.length * GAP_RATES.length)) / FAULTS.length)];
  return createPlant(seed, {
    fault,
    gapRates: { reworkParent: gap, packingList: gap, toolNoteOnly: gap },
    simulateDefects: true,
    scenario,
  });
}

export function shiftEndMs(isoTime: string): number {
  const date = new Date(isoTime);
  const hour = date.getUTCHours();
  const end = new Date(date);
  end.setUTCMinutes(0, 0, 0);
  if (hour >= 6 && hour < 12) end.setUTCHours(12);
  else if (hour >= 12 && hour < 20) end.setUTCHours(20);
  else if (hour >= 20) end.setUTCHours(24);
  else end.setUTCHours(6);
  return end.getTime();
}

function batchAffected(batch: Batch, run: Run, truth: GroundTruth): boolean {
  if (Date.parse(batch.producedAt) < Date.parse(truth.startTime) && truth.faultType !== "material") return false;
  if (truth.faultType === "toolWear") return run.toolId === truth.targetId;
  if (truth.faultType === "machine") return run.machineId === truth.targetId;
  return run.lotId === truth.targetId;
}

function trueContents(plant: Plant, truth: GroundTruth, pallet: Pallet): { batchId: string; qty: number }[] {
  const index = indexPlant(plant);
  let contents = pallet.contents;
  if (pallet.packingListMissing) {
    const latent = plant.latents.find((item) => item.subjectId === pallet.id);
    const optionId = latent ? truth.latentTruth[latent.id] : undefined;
    const option = latent?.options.find((item) => item.id === optionId) ?? latent?.options[0];
    contents = option ? [{ sourceId: option.batchId, qty: option.qty }] : [];
  }
  const out: { batchId: string; qty: number }[] = [];
  for (const content of contents) {
    const rework = index.reworkById.get(content.sourceId);
    if (!rework) {
      out.push({ batchId: content.sourceId, qty: content.qty });
      continue;
    }
    let parent = rework.parentBatchId;
    if (!parent) {
      const latent = plant.latents.find((item) => item.subjectId === rework.id);
      const option = latent?.options.find((item) => item.id === (latent ? truth.latentTruth[latent.id] : undefined));
      parent = option?.batchId ?? null;
    }
    if (parent) out.push({ batchId: parent, qty: content.qty });
  }
  return out;
}

function unitSplit(plant: Plant, truth: GroundTruth, pallet: Pallet): { qty: number; defective: number; good: number; exposed: number } {
  const index = indexPlant(plant);
  let qty = 0;
  let defective = 0;
  let exposed = 0;
  for (const source of trueContents(plant, truth, pallet)) {
    const batch = index.batchById.get(source.batchId);
    const run = batch ? index.runById.get(batch.runId) : undefined;
    qty += source.qty;
    if (!batch || batch.qty <= 0 || !run) continue;
    const share = source.qty / batch.qty;
    defective += (truth.defectiveByBatch[source.batchId] ?? 0) * share;
    if (batchAffected(batch, run, truth)) exposed += source.qty;
  }
  return { qty, defective, good: Math.max(0, qty - defective), exposed };
}

function minutesToDecide(plant: Plant, run: PolicyRun): number | null {
  const detected = Date.parse(plant.incident.detectedAt);
  const decided = Date.parse(run.decidedAt);
  for (const pallet of plant.pallets) {
    const order = plant.orders.find((item) => item.palletIds.includes(pallet.id));
    if (!order || decided > Date.parse(order.dispatchAt)) return null;
  }
  return (decided - detected) / 60_000;
}

function orderDefective(plant: Plant, truth: GroundTruth, orderId: string): boolean {
  const order = plant.orders.find((item) => item.id === orderId);
  if (!order) return false;
  return order.palletIds.some((palletId) => {
    const pallet = plant.pallets.find((item) => item.id === palletId);
    return pallet ? unitSplit(plant, truth, pallet).defective > 0 : false;
  });
}

export function scoreIncident(bundle: PlantBundle, assumptions: Assumptions, run: PolicyRun): IncidentScore {
  const defectMs = Date.parse(bundle.plant.incident.detectedAt);
  const endMs = shiftEndMs(bundle.plant.incident.detectedAt);
  let goodUnitHoursHeld = 0;
  let escapedDefects = 0;
  let heldQty = 0;
  let shippedQty = 0;
  let heldExposedQty = 0;
  let heldGoodQty = 0;

  for (const decision of run.decisions) {
    const pallet = bundle.plant.pallets.find((item) => item.id === decision.palletId);
    if (!pallet) continue;
    const units = unitSplit(bundle.plant, bundle.groundTruth, pallet);
    const releaseMs = decision.releasedAt ? Date.parse(decision.releasedAt) : endMs;
    const hours = Math.max(0, (Math.min(releaseMs, endMs) - defectMs) / 3_600_000);
    goodUnitHoursHeld += units.good * hours;
    if (decision.ship) {
      escapedDefects += units.defective;
      shippedQty += units.qty;
    } else {
      heldQty += units.qty;
      heldExposedQty += units.exposed;
      heldGoodQty += Math.max(0, units.qty - units.exposed);
    }
  }

  let onTimeOrders = 0;
  for (const order of bundle.plant.orders) {
    const truck = Date.parse(order.dispatchAt);
    const pallets = run.decisions.filter((decision) => decision.orderId === order.id);
    const shipped =
      pallets.length === order.palletIds.length &&
      pallets.every((decision) => decision.ship && decision.releasedAt != null && Date.parse(decision.releasedAt) <= truck);
    if (shipped) onTimeOrders += 1;
  }

  let brier: number | null = null;
  if (run.policy === "ours" && run.exposures.length > 0) {
    const total = run.exposures.reduce((sum, exposure) => {
      const y = orderDefective(bundle.plant, bundle.groundTruth, exposure.orderId) ? 1 : 0;
      return sum + (exposure.p - y) ** 2;
    }, 0);
    brier = total / run.exposures.length;
  }

  return {
    policy: run.policy,
    goodUnitHoursHeld,
    minutesToDecide: minutesToDecide(bundle.plant, run),
    escapedDefects,
    ordersOnTimePct: bundle.plant.orders.length ? (100 * onTimeOrders) / bundle.plant.orders.length : 0,
    brier,
    checks: run.checks.length,
    heldQty,
    shippedQty,
    heldExposedQty,
    heldGoodQty,
    onTimeOrders,
  };
}

/** Turn an action id into the evidence the simulator's hidden labels imply. */
export function makeReveal(plant: Plant, truth: GroundTruth, assumptions: Assumptions, rng: () => number): Reveal {
  return (actionId, at): EvidenceItem | null => {
    if (actionId.startsWith("test-")) {
      const sampleId = actionId.slice("test-".length);
      const sample = plant.samples.find((item) => item.id === sampleId);
      if (!sample) return null;
      const defective = truth.sampleDefective[sampleId] ?? false;
      return { id: `bench-${actionId}`, type: "test", sampleId, batchId: sample.batchId, pass: !defective, at };
    }
    if (actionId.startsWith("fetch-")) {
      const latentId = actionId.slice("fetch-".length);
      const optionId = truth.latentTruth[latentId];
      if (!optionId) return null;
      return { id: `bench-${actionId}`, type: "record", latentId, optionId, at };
    }
    if (actionId.startsWith("ask-")) {
      const latentId = actionId.slice("ask-".length);
      const latent = plant.latents.find((item) => item.id === latentId);
      const truthOption = truth.latentTruth[latentId];
      if (!latent || !truthOption) return null;
      let optionId = truthOption;
      if (rng() > assumptions.supervisorReliability) {
        const others = latent.options.filter((option) => option.id !== truthOption);
        optionId = others[Math.floor(rng() * others.length)]?.id ?? truthOption;
      }
      return { id: `bench-${actionId}`, type: "answer", latentId, optionId, reliability: assumptions.supervisorReliability, at };
    }
    return null;
  };
}

export interface PairedScores {
  scores: Record<PolicyId, IncidentScore>;
  reliability: { p: number; y: number }[];
  runs: Record<PolicyId, PolicyRun>;
}

/** Same plant and the same clock. Random spends the minutes until dispatch; it does not copy our check list. */
export function runPolicies(bundle: PlantBundle, assumptions: Assumptions, seed: number): PairedScores {
  const oursRun = ours(bundle.plant, assumptions, makeReveal(bundle.plant, bundle.groundTruth, assumptions, mulberry32(seed + 100_003)));
  const randomRun = randomChecks(
    bundle.plant,
    assumptions,
    makeReveal(bundle.plant, bundle.groundTruth, assumptions, mulberry32(seed + 200_003)),
    mulberry32(seed + 300_003),
  );
  const holdRun = holdAll(bundle.plant, assumptions);
  const runs = { holdAll: holdRun, randomChecks: randomRun, ours: oursRun };
  const scores = {
    holdAll: scoreIncident(bundle, assumptions, holdRun),
    randomChecks: scoreIncident(bundle, assumptions, randomRun),
    ours: scoreIncident(bundle, assumptions, oursRun),
  };
  const reliability = oursRun.exposures.map((exposure) => ({
    p: exposure.p,
    y: orderDefective(bundle.plant, bundle.groundTruth, exposure.orderId) ? 1 : 0,
  }));
  return { scores, reliability, runs };
}

export function evaluateIncident(bundle: PlantBundle, assumptions: Assumptions, rng: () => number): Record<"holdAll" | "random" | "ours", PolicyMetrics> {
  const oursRun = ours(bundle.plant, assumptions, makeReveal(bundle.plant, bundle.groundTruth, assumptions, rng));
  const randomRun = randomChecks(bundle.plant, assumptions, makeReveal(bundle.plant, bundle.groundTruth, assumptions, rng), rng);
  const named = {
    holdAll: scoreIncident(bundle, assumptions, holdAll(bundle.plant, assumptions)),
    random: scoreIncident(bundle, assumptions, randomRun),
    ours: scoreIncident(bundle, assumptions, oursRun),
  };
  const label = { holdAll: "Hold by lot or shift", random: "Random checks", ours: "The Last Good Part" } as const;
  return {
    holdAll: asMetrics(named.holdAll, label.holdAll),
    random: asMetrics(named.random, label.random),
    ours: asMetrics(named.ours, label.ours),
  };
}

function asMetrics(score: IncidentScore, name: string): PolicyMetrics {
  return {
    name,
    goodUnitHours: score.goodUnitHoursHeld,
    actions: score.checks,
    escapedDefectives: score.escapedDefects,
    ordersOnTime: score.onTimeOrders,
    heldQty: score.heldQty,
    shippedQty: score.shippedQty,
    heldExposedQty: score.heldExposedQty,
    heldGoodQty: score.heldGoodQty,
  };
}

export interface Square {
  tone: "exposed" | "good" | "shipped";
}

export interface RuleComparison {
  baselineHeld: number;
  oursHeld: number;
  baselineShipped: number;
  oursShipped: number;
  baseline: Square[];
  ours: Square[];
  squareShafts: number;
  totalQty: number;
}

function squaresFrom(heldExposed: number, heldGood: number, shipped: number, squareShafts: number): Square[] {
  const squares: Square[] = [];
  const push = (n: number, tone: Square["tone"]) => {
    const count = Math.max(0, Math.round(n / squareShafts));
    for (let i = 0; i < count; i++) squares.push({ tone });
  };
  push(heldExposed, "exposed");
  push(heldGood, "good");
  push(shipped, "shipped");
  return squares;
}

/** One demo incident, both rules, for the landing comparison. Deterministic. */
export function demoComparison(assumptions: Assumptions): RuleComparison {
  const bundle = createPlant(2036, { simulateDefects: true });
  const paired = runPolicies(bundle, assumptions, 2036);
  const squareShafts = 100;
  return {
    baselineHeld: paired.scores.holdAll.heldQty,
    oursHeld: paired.scores.ours.heldQty,
    baselineShipped: paired.scores.holdAll.shippedQty,
    oursShipped: paired.scores.ours.shippedQty,
    baseline: squaresFrom(paired.scores.holdAll.heldExposedQty, paired.scores.holdAll.heldGoodQty, paired.scores.holdAll.shippedQty, squareShafts),
    ours: squaresFrom(paired.scores.ours.heldExposedQty, paired.scores.ours.heldGoodQty, paired.scores.ours.shippedQty, squareShafts),
    squareShafts,
    totalQty: bundle.plant.orders.reduce((sum, order) => sum + order.qty, 0),
  };
}

export function bootstrapInterval(values: number[], rng: () => number, samples = 1000): Interval {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const boots: number[] = [];
  for (let sample = 0; sample < samples; sample++) {
    let total = 0;
    for (let i = 0; i < values.length; i++) total += values[Math.floor(rng() * values.length)];
    boots.push(total / values.length);
  }
  boots.sort((a, b) => a - b);
  return {
    mean,
    lo: boots[Math.round(0.025 * (samples - 1))],
    hi: boots[Math.round(0.975 * (samples - 1))],
  };
}

export function summariseChecks(values: (number | null)[], rng: () => number): DecisionSummary {
  const decided = values.filter((value): value is number => value != null);
  const notBeforeTruck = values.length - decided.length;
  if (decided.length === 0) return { mean: null, lo: null, hi: null, decided: 0, notBeforeTruck };
  const interval = bootstrapInterval(decided, rng);
  return { ...interval, decided: decided.length, notBeforeTruck };
}

/** Rescore a finished run as if an order ships only when its exposure is below `threshold` and the truck has not left. */
export function scoreAtThreshold(bundle: PlantBundle, assumptions: Assumptions, run: PolicyRun, threshold: number): { goodUnitHoursHeld: number; escapedDefects: number } {
  const decided = Date.parse(run.decidedAt);
  const decisions = bundle.plant.pallets.map((pallet) => {
    const order = bundle.plant.orders.find((item) => item.palletIds.includes(pallet.id));
    const exposure = order ? run.exposures.find((item) => item.orderId === order.id) : undefined;
    const truck = order ? Date.parse(order.dispatchAt) : Number.POSITIVE_INFINITY;
    const ship = (exposure?.p ?? 1) < threshold && decided <= truck;
    return {
      palletId: pallet.id,
      orderId: order?.id ?? "",
      ship,
      releasedAt: ship ? run.decidedAt : null,
    };
  });
  const scored = scoreIncident(bundle, assumptions, { ...run, decisions });
  return { goodUnitHoursHeld: scored.goodUnitHoursHeld, escapedDefects: scored.escapedDefects };
}

export function reliabilityBins(points: { p: number; y: number }[], binCount = 5): ReliabilityBin[] {
  const bins = Array.from({ length: binCount }, (_, index) => ({ pMean: 0, freq: 0, count: 0, lo: index / binCount }));
  for (const point of points) {
    const index = Math.min(binCount - 1, Math.max(0, Math.floor(point.p * binCount)));
    bins[index].count += 1;
    bins[index].pMean += point.p;
    bins[index].freq += point.y;
  }
  return bins.map((bin) => ({
    pMean: bin.count ? bin.pMean / bin.count : bin.lo + 0.5 / binCount,
    freq: bin.count ? bin.freq / bin.count : 0,
    count: bin.count,
  }));
}

export function benchmarkConfig(assumptions: Assumptions = DEFAULT_ASSUMPTIONS): Record<string, unknown> {
  return {
    faultTypes: FAULTS.map((fault) => fault.type),
    faultTargets: Object.fromEntries(FAULTS.map((fault) => [fault.type, fault.target])),
    gapRates: [...GAP_RATES],
    gapFields: ["reworkParent", "packingList", "toolNoteOnly"],
    assignment: "seed s uses faultTypes[(s-1) % 3] and gapRates[floor(((s-1) % 9) / 3)]",
    planner: "lib/planner buildPlan, re-ranked after each realised outcome",
    clock: "a check is affordable only when its duration finishes before the last truck",
    random: "uniform among affordable checks until none remain",
    holdShip: "expectedLoss: hold when hold cost <= expected escape cost",
    minutesToDecide: "minutes from detection until every pallet is ship-or-hold, else not decided before the truck",
    bootstrapSamples: 1000,
    assumptions,
  };
}

export type { CheckStep, PalletDecision, PolicyId };
