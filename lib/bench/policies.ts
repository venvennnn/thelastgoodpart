import { bocpd } from "../changepoint/bocpd";
import type { ChangepointResult } from "../changepoint/bocpd";
import { infer, type Posterior } from "../infer/posterior";
import { mulberry32 } from "../math";
import { createPlant, indexPlant, initialEvidence } from "../sim/plant";
import type { Assumptions, EvidenceItem, GroundTruth, Plant, PlantBundle } from "../types";
import { expectedLoss, rankActions } from "../voi/rank";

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

interface Decision {
  orderId: string;
  ship: boolean;
}

function realisedDefectives(plant: Plant, truth: GroundTruth, batchId: string, qty: number): number {
  const batch = plant.batches.find((b) => b.id === batchId);
  if (!batch || batch.qty <= 0) return 0;
  return (truth.defectiveByBatch[batchId] ?? 0) * (qty / batch.qty);
}

function affectedQty(plant: Plant, truth: GroundTruth, batchId: string, qty: number): number {
  const batch = plant.batches.find((b) => b.id === batchId);
  const run = batch ? plant.runs.find((r) => r.id === batch.runId) : undefined;
  if (!batch || !run) return 0;
  const produced = Date.parse(batch.producedAt);
  const start = Date.parse(truth.startTime);
  let affected = false;
  if (truth.faultType === "material") affected = run.lotId === truth.targetId;
  else if (produced >= start && truth.faultType === "toolWear") affected = run.toolId === truth.targetId;
  else if (produced >= start && truth.faultType === "machine") affected = run.machineId === truth.targetId;
  return affected ? qty : 0;
}

/** Sources an order might contain, including every latent option (conservative). */
function candidateBatches(plant: Plant, orderId: string): { batchId: string; qty: number }[] {
  const index = indexPlant(plant);
  const order = index.orderById.get(orderId);
  if (!order) return [];
  const out: { batchId: string; qty: number }[] = [];
  for (const palletId of order.palletIds) {
    const pallet = index.palletById.get(palletId);
    if (!pallet) continue;
    const contents = pallet.packingListMissing
      ? (pallet.contentCandidates ?? []).map((c) => ({ sourceId: c.sourceId, qty: c.qty }))
      : pallet.contents;
    for (const content of contents) {
      const rework = index.reworkById.get(content.sourceId);
      if (!rework) {
        out.push({ batchId: content.sourceId, qty: content.qty });
        continue;
      }
      const parents = rework.parentBatchId
        ? [rework.parentBatchId]
        : (rework.parentCandidates ?? []).map((c) => c.batchId);
      for (const parent of parents) out.push({ batchId: parent, qty: content.qty });
    }
  }
  return out;
}

function sharesLotOrShift(plant: Plant, orderId: string): boolean {
  const index = indexPlant(plant);
  const failed = index.batchById.get(plant.incident.failedBatchId);
  const failedRun = failed ? index.runById.get(failed.runId) : undefined;
  if (!failed || !failedRun) return true;
  return candidateBatches(plant, orderId).some((source) => {
    const batch = index.batchById.get(source.batchId);
    const run = batch ? index.runById.get(batch.runId) : undefined;
    if (!run) return false;
    return run.lotId === failedRun.lotId || run.shift === failedRun.shift;
  });
}

function scoreDecisions(plant: Plant, truth: GroundTruth, decisions: Decision[], actions: number, assumptions: Assumptions): PolicyMetrics {
  let goodUnitHours = 0;
  let escaped = 0;
  let onTime = 0;
  let heldQty = 0;
  let shippedQty = 0;
  let heldExposedQty = 0;
  let heldGoodQty = 0;
  for (const decision of decisions) {
    const order = plant.orders.find((o) => o.id === decision.orderId);
    if (!order) continue;
    const resolved = resolveTrue(plant, truth, order.id);
    const defects = resolved.reduce((s, source) => s + realisedDefectives(plant, truth, source.batchId, source.qty), 0);
    const exposed = resolved.reduce((s, source) => s + affectedQty(plant, truth, source.batchId, source.qty), 0);
    const good = Math.max(0, order.qty - defects);
    if (decision.ship) {
      escaped += defects;
      onTime += 1;
      shippedQty += order.qty;
    } else {
      goodUnitHours += good * assumptions.holdHours;
      heldQty += order.qty;
      heldExposedQty += exposed;
      heldGoodQty += Math.max(0, order.qty - exposed);
    }
  }
  return {
    name: "",
    goodUnitHours,
    actions,
    escapedDefectives: escaped,
    ordersOnTime: onTime,
    heldQty,
    shippedQty,
    heldExposedQty,
    heldGoodQty,
  };
}

function resolveTrue(plant: Plant, truth: GroundTruth, orderId: string): { batchId: string; qty: number }[] {
  const index = indexPlant(plant);
  const order = index.orderById.get(orderId);
  if (!order) return [];
  const z: Record<string, string> = { ...truth.latentTruth };
  const out: { batchId: string; qty: number }[] = [];
  for (const palletId of order.palletIds) {
    const pallet = index.palletById.get(palletId);
    if (!pallet) continue;
    let contents = pallet.contents;
    if (pallet.packingListMissing) {
      const latent = plant.latents.find((l) => l.subjectId === pallet.id);
      const optionId = latent ? z[latent.id] : undefined;
      const option = latent?.options.find((o) => o.id === optionId) ?? latent?.options[0];
      contents = option ? [{ sourceId: option.batchId, qty: option.qty }] : [];
    }
    for (const content of contents) {
      const rework = index.reworkById.get(content.sourceId);
      if (!rework) {
        out.push({ batchId: content.sourceId, qty: content.qty });
        continue;
      }
      let parent = rework.parentBatchId;
      if (!parent) {
        const latent = plant.latents.find((l) => l.subjectId === rework.id);
        const option = latent?.options.find((o) => o.id === z[latent.id]);
        parent = option?.batchId ?? null;
      }
      if (parent) out.push({ batchId: parent, qty: content.qty });
    }
  }
  return out;
}

export function conservativeHoldQty(plant: Plant): number {
  return plant.orders.reduce((sum, order) => (sharesLotOrShift(plant, order.id) ? sum + order.qty : sum), 0);
}

export function holdAllPolicy(bundle: PlantBundle, assumptions: Assumptions): PolicyMetrics {
  const decisions = bundle.plant.orders.map((order) => ({
    orderId: order.id,
    ship: !sharesLotOrShift(bundle.plant, order.id),
  }));
  return { ...scoreDecisions(bundle.plant, bundle.groundTruth, decisions, 0, assumptions), name: "Hold by lot or shift" };
}

function applyTruthOutcome(plant: Plant, truth: GroundTruth, actionId: string, rng: () => number, assumptions: Assumptions): EvidenceItem | null {
  const at = plant.incident.detectedAt;
  if (actionId.startsWith("test-")) {
    const sampleId = actionId.slice("test-".length);
    const sample = plant.samples.find((s) => s.id === sampleId);
    if (!sample) return null;
    const defective = truth.sampleDefective[sampleId] ?? false;
    return { id: `pol-${actionId}`, type: "test", sampleId, batchId: sample.batchId, pass: !defective, at };
  }
  if (actionId.startsWith("fetch-")) {
    const latentId = actionId.slice("fetch-".length);
    const optionId = truth.latentTruth[latentId];
    if (!optionId) return null;
    return { id: `pol-${actionId}`, type: "record", latentId, optionId, at };
  }
  if (actionId.startsWith("ask-")) {
    const latentId = actionId.slice("ask-".length);
    const latent = plant.latents.find((l) => l.id === latentId);
    const truthOption = truth.latentTruth[latentId];
    if (!latent || !truthOption) return null;
    let optionId = truthOption;
    if (rng() > assumptions.supervisorReliability) {
      const others = latent.options.filter((o) => o.id !== truthOption);
      optionId = others[Math.floor(rng() * others.length)]?.id ?? truthOption;
    }
    return {
      id: `pol-${actionId}`,
      type: "answer",
      latentId,
      optionId,
      reliability: assumptions.supervisorReliability,
      at,
    };
  }
  return null;
}

function runActivePolicy(
  bundle: PlantBundle,
  assumptions: Assumptions,
  mode: "ours" | "random",
  rng: () => number,
  changepoint: ChangepointResult,
): { metrics: PolicyMetrics; posterior: Posterior; evidence: EvidenceItem[] } {
  const plant = bundle.plant;
  const evidence = initialEvidence(plant);
  const firstTruck = Math.min(...plant.orders.map((o) => Date.parse(o.dispatchAt)));
  let cursor = Date.parse(plant.incident.detectedAt);
  const taken = new Set<string>();
  let actions = 0;
  const budget = 4;
  while (actions < budget) {
    const posterior = infer(plant, evidence, assumptions, changepoint);
    const ranked = rankActions(
      {
        plant,
        evidence,
        assumptions,
        changepoint,
        minutesLeft: (orderId) => {
          const order = plant.orders.find((o) => o.id === orderId);
          return order ? (Date.parse(order.dispatchAt) - cursor) / 60000 : 0;
        },
        nowIso: new Date(cursor).toISOString(),
      },
      posterior,
    ).filter((action) => action.voiPerMin > 0 && !taken.has(action.id));
    if (ranked.length === 0) break;
    const choice = mode === "ours" ? ranked[0] : ranked[Math.floor(rng() * ranked.length)];
    if (cursor + choice.durationMin * 60000 > firstTruck && mode === "ours" && choice.voi <= 0) break;
    const outcome = applyTruthOutcome(plant, bundle.groundTruth, choice.id, rng, assumptions);
    if (!outcome) break;
    evidence.push(outcome);
    taken.add(choice.id);
    cursor += choice.durationMin * 60000;
    actions += 1;
  }
  const posterior = infer(plant, evidence, assumptions, changepoint);
  const loss = expectedLoss(posterior, assumptions);
  const decisions = loss.perOrder.map((row) => ({ orderId: row.orderId, ship: row.choice === "ship" }));
  return {
    metrics: { ...scoreDecisions(plant, bundle.groundTruth, decisions, actions, assumptions), name: mode === "ours" ? "The Last Good Part" : "Random sampling" },
    posterior,
    evidence,
  };
}

export function evaluateIncident(bundle: PlantBundle, assumptions: Assumptions, rng: () => number) {
  const changepoint = bocpd(
    bundle.plant.gauges.map((g) => ({ t: g.t, value: g.deviationMm })),
    assumptions.bocpdRunLength,
  );
  const holdAll = holdAllPolicy(bundle, assumptions);
  const random = runActivePolicy(bundle, assumptions, "random", rng, changepoint);
  const ours = runActivePolicy(bundle, assumptions, "ours", rng, changepoint);
  const calibration = ours.posterior.orders.map((order) => {
    const resolved = resolveTrue(bundle.plant, bundle.groundTruth, order.orderId);
    const defects = resolved.reduce((s, source) => s + realisedDefectives(bundle.plant, bundle.groundTruth, source.batchId, source.qty), 0);
    return { p: order.p, y: defects > 0 ? 1 : 0 };
  });
  return { holdAll, random: random.metrics, ours: ours.metrics, calibration, changepoint };
}

export interface BenchmarkReport {
  n: number;
  generatedAt: string;
  policies: Record<"holdAll" | "random" | "ours", PolicyMetrics>;
  brier: number;
  bins: { pMean: number; freq: number; count: number }[];
}

function average(metrics: PolicyMetrics[]): PolicyMetrics {
  const n = metrics.length || 1;
  const base = metrics[0];
  const sum = (key: keyof PolicyMetrics) => metrics.reduce((s, m) => s + (m[key] as number), 0) / n;
  return {
    name: base?.name ?? "",
    goodUnitHours: sum("goodUnitHours"),
    actions: sum("actions"),
    escapedDefectives: sum("escapedDefectives"),
    ordersOnTime: sum("ordersOnTime"),
    heldQty: sum("heldQty"),
    shippedQty: sum("shippedQty"),
    heldExposedQty: sum("heldExposedQty"),
    heldGoodQty: sum("heldGoodQty"),
  };
}

export function runBenchmark(n: number, assumptions: Assumptions, gapRate = 0.7, seed0 = 1): BenchmarkReport {
  const all = { holdAll: [] as PolicyMetrics[], random: [] as PolicyMetrics[], ours: [] as PolicyMetrics[] };
  const points: { p: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const seed = seed0 + i;
    const bundle = createPlant(seed === 2036 ? 2037 : seed, {
      gapRates: { reworkParent: gapRate, packingList: gapRate, toolNoteOnly: gapRate },
    });
    const rng = mulberry32(seed + 17);
    const result = evaluateIncident(bundle, assumptions, rng);
    all.holdAll.push(result.holdAll);
    all.random.push(result.random);
    all.ours.push(result.ours);
    points.push(...result.calibration);
  }
  const binCount = 5;
  const bins = Array.from({ length: binCount }, (_, i) => ({ pMean: 0, freq: 0, count: 0, lo: i / binCount }));
  for (const point of points) {
    const index = Math.min(binCount - 1, Math.floor(point.p * binCount));
    bins[index].count += 1;
    bins[index].pMean += point.p;
    bins[index].freq += point.y;
  }
  const cleanBins = bins.map((bin) => ({
    pMean: bin.count ? bin.pMean / bin.count : bin.lo + 0.5 / binCount,
    freq: bin.count ? bin.freq / bin.count : 0,
    count: bin.count,
  }));
  const brier = points.length ? points.reduce((s, p) => s + (p.p - p.y) ** 2, 0) / points.length : 0;
  return {
    n,
    generatedAt: new Date().toISOString(),
    policies: { holdAll: average(all.holdAll), random: average(all.random), ours: average(all.ours) },
    brier,
    bins: cleanBins,
  };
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
  const rng = mulberry32(2036);
  const result = evaluateIncident(bundle, assumptions, rng);
  const squareShafts = 100;
  return {
    baselineHeld: result.holdAll.heldQty,
    oursHeld: result.ours.heldQty,
    baselineShipped: result.holdAll.shippedQty,
    oursShipped: result.ours.shippedQty,
    baseline: squaresFrom(result.holdAll.heldExposedQty, result.holdAll.heldGoodQty, result.holdAll.shippedQty, squareShafts),
    ours: squaresFrom(result.ours.heldExposedQty, result.ours.heldGoodQty, result.ours.shippedQty, squareShafts),
    squareShafts,
    totalQty: bundle.plant.orders.reduce((s, o) => s + o.qty, 0),
  };
}
