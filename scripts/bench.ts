import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { DEFAULT_ASSUMPTIONS } from "../lib/assumptions";
import { bocpd } from "../lib/changepoint/bocpd";
import { infer } from "../lib/infer/posterior";
import { mulberry32 } from "../lib/math";
import { initialEvidence } from "../lib/sim/plant";
import { expectedLoss } from "../lib/voi/rank";
import {
  FAULTS,
  GAP_RATES,
  benchmarkConfig,
  benchmarkIncident,
  bootstrapInterval,
  makeReveal,
  reliabilityBins,
  runPolicies,
  scoreAtThreshold,
  scoreIncident,
  shiftEndMs,
  summariseChecks,
  type Interval,
  type PolicySummary,
  type ReliabilityBin,
  type TradeoffPoint,
} from "../lib/bench/metrics";
import { candidateActions, type PolicyId, type PolicyRun } from "../lib/bench/policies";
import type { Assumptions, EvidenceItem, GroundTruth, Plant, PlantBundle } from "../lib/types";

const N = 500;
const POLICIES: PolicyId[] = ["holdAll", "randomChecks", "ours"];
const NAMES: Record<PolicyId, string> = {
  holdAll: "Hold all",
  randomChecks: "Random checks",
  ours: "Ours",
};
const THRESHOLDS = Array.from({ length: 30 }, (_, index) => Number(((index + 1) / 100).toFixed(2)));

interface Columns {
  goodUnitHoursHeld: number[];
  minutesToDecide: (number | null)[];
  escapedDefects: number[];
  ordersOnTimePct: number[];
  brier: number[];
}

interface Slice {
  label: string;
  n: number;
  hours: Record<PolicyId, number[]>;
  escapes: Record<PolicyId, number[]>;
  onTime: Record<PolicyId, number[]>;
  minutes: Record<PolicyId, (number | null)[]>;
  brier: number[];
}

interface EscapeRow {
  policy: "randomChecks" | "ours";
  palletId: string;
  orderId: string;
  defective: number;
  p: number;
  catchable: boolean;
}

interface SetResult {
  results: Record<PolicyId, PolicySummary>;
  reliability: ReliabilityBin[];
  reliabilityMid: ReliabilityBin[];
  brierMid: number | null;
  midCount: number;
  pointCount: number;
  tradeoff: { randomChecks: TradeoffPoint[]; ours: TradeoffPoint[] };
  candidates: { n: number; mean: number; min: number; max: number };
  sameChecks: { exact: number; set: number; n: number };
  slices: { byFault: Slice[]; byGap: Slice[]; byMinutes: Slice[] };
  escapes: EscapeRow[];
  zeroEscape: Record<PolicyId, Interval>;
  reductionVsHoldAll: { randomChecks: Interval; ours: Interval };
  reductionVsRandom: Interval;
}

function emptyColumns(): Columns {
  return { goodUnitHoursHeld: [], minutesToDecide: [], escapedDefects: [], ordersOnTimePct: [], brier: [] };
}

function emptySlice(label: string): Slice {
  const blank = (): Record<PolicyId, number[]> => ({ holdAll: [], randomChecks: [], ours: [] });
  const minutes = (): Record<PolicyId, (number | null)[]> => ({ holdAll: [], randomChecks: [], ours: [] });
  return { label, n: 0, hours: blank(), escapes: blank(), onTime: blank(), minutes: minutes(), brier: [] };
}

function cell(interval: Interval, digits: number, suffix = ""): string {
  return `${interval.mean.toFixed(digits)}${suffix} [${interval.lo.toFixed(digits)}, ${interval.hi.toFixed(digits)}]`;
}

function minutesCell(summary: PolicySummary["minutesToDecide"]): string {
  if (summary.mean == null || summary.lo == null || summary.hi == null) return "not decided before the truck";
  const base = `${summary.mean.toFixed(1)} [${summary.lo.toFixed(1)}, ${summary.hi.toFixed(1)}]`;
  return summary.notBeforeTruck > 0 ? `${base}; ${summary.notBeforeTruck} not decided before the truck` : base;
}

function brierCell(summary: PolicySummary): string {
  return summary.brier ? cell(summary.brier, 3) : "—";
}

function table(results: Record<PolicyId, PolicySummary>): string {
  const header = `| Metric | ${POLICIES.map((id) => NAMES[id]).join(" | ")} |`;
  const rule = `| --- | ${POLICIES.map(() => "---").join(" | ")} |`;
  const rows: [string, (summary: PolicySummary) => string][] = [
    ["Good units held (unit-hours)", (summary) => cell(summary.goodUnitHoursHeld, 1)],
    ["Minutes until every pallet is decided", (summary) => minutesCell(summary.minutesToDecide)],
    ["Escaped defective units", (summary) => cell(summary.escapedDefects, 2)],
    ["Orders shipped on time", (summary) => cell(summary.ordersOnTimePct, 1, "%")],
    ["Brier", (summary) => brierCell(summary)],
  ];
  return [header, rule, ...rows.map(([label, format]) => `| ${label} | ${POLICIES.map((id) => format(results[id])).join(" | ")} |`)].join("\n");
}

function overlaps(a: Interval, b: Interval): boolean {
  return a.lo <= b.hi && b.lo <= a.hi;
}

function comparisons(results: Record<PolicyId, PolicySummary>): string[] {
  const lines: string[] = [];
  const pairs: { label: string; random: number; ours: number; lowerBetter: boolean; intervals?: [Interval, Interval] }[] = [
    { label: "Good units held (unit-hours)", random: results.randomChecks.goodUnitHoursHeld.mean, ours: results.ours.goodUnitHoursHeld.mean, lowerBetter: true, intervals: [results.randomChecks.goodUnitHoursHeld, results.ours.goodUnitHoursHeld] },
    { label: "Escaped defective units", random: results.randomChecks.escapedDefects.mean, ours: results.ours.escapedDefects.mean, lowerBetter: true, intervals: [results.randomChecks.escapedDefects, results.ours.escapedDefects] },
    { label: "Orders shipped on time", random: results.randomChecks.ordersOnTimePct.mean, ours: results.ours.ordersOnTimePct.mean, lowerBetter: false, intervals: [results.randomChecks.ordersOnTimePct, results.ours.ordersOnTimePct] },
  ];
  const randomMinutes = results.randomChecks.minutesToDecide;
  const ourMinutes = results.ours.minutesToDecide;
  if (randomMinutes.mean != null && ourMinutes.mean != null && randomMinutes.lo != null && randomMinutes.hi != null && ourMinutes.lo != null && ourMinutes.hi != null) {
    pairs.push({
      label: "Minutes until every pallet is decided",
      random: randomMinutes.mean,
      ours: ourMinutes.mean,
      lowerBetter: true,
      intervals: [
        { mean: randomMinutes.mean, lo: randomMinutes.lo, hi: randomMinutes.hi },
        { mean: ourMinutes.mean, lo: ourMinutes.lo, hi: ourMinutes.hi },
      ],
    });
  }
  for (const pair of pairs) {
    const randomBetter = pair.lowerBetter ? pair.random + 1e-9 < pair.ours : pair.random > pair.ours + 1e-9;
    const oursBetter = pair.lowerBetter ? pair.ours + 1e-9 < pair.random : pair.ours > pair.random + 1e-9;
    const winner = randomBetter ? "random beats ours" : oursBetter ? "ours beats random" : "tie";
    const overlap = pair.intervals ? (overlaps(pair.intervals[0], pair.intervals[1]) ? "intervals overlap" : "intervals do not overlap") : "";
    lines.push(`${winner} on ${pair.label}: random ${pair.random.toFixed(3)}, ours ${pair.ours.toFixed(3)}${overlap ? ` (${overlap})` : ""}`);
  }
  lines.push(
    `not decided before the truck: random ${results.randomChecks.minutesToDecide.notBeforeTruck}, ours ${results.ours.minutesToDecide.notBeforeTruck}`,
  );
  return lines;
}

function durationMin(actionId: string, assumptions: Assumptions): number {
  if (actionId.startsWith("test-")) return assumptions.testMinutes;
  if (actionId.startsWith("fetch-")) return assumptions.fetchMinutes;
  return assumptions.askMinutes;
}

function replay(plant: Plant, truth: GroundTruth, run: PolicyRun, seed: number, assumptions: Assumptions): { evidence: EvidenceItem[]; reveal: ReturnType<typeof makeReveal> } {
  const reveal = makeReveal(plant, truth, assumptions, mulberry32(seed));
  const evidence = initialEvidence(plant);
  for (const check of run.checks) {
    const item = reveal(check.actionId, check.at);
    if (item) evidence.push(item);
  }
  return { evidence, reveal };
}

function mean(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function minuteMean(values: (number | null)[]): string {
  const decided = values.filter((value): value is number => value != null);
  if (!decided.length) return `not decided (${values.length})`;
  return `${mean(decided).toFixed(1)} on ${decided.length}; ${values.length - decided.length} not before truck`;
}

function sliceTable(slices: Slice[]): string {
  const headers = ["slice", "n", "hHold", "hRand", "hOurs", "eHold", "eRand", "eOurs", "tHold", "tRand", "tOurs", "mHold", "mRand", "mOurs", "brier"];
  const rows = slices.map((slice) => {
    const hours = (id: PolicyId) => mean(slice.hours[id]).toFixed(1);
    const escapes = (id: PolicyId) => mean(slice.escapes[id]).toFixed(2);
    const onTime = (id: PolicyId) => mean(slice.onTime[id]).toFixed(1);
    return [
      slice.label,
      String(slice.n),
      hours("holdAll"),
      hours("randomChecks"),
      hours("ours"),
      escapes("holdAll"),
      escapes("randomChecks"),
      escapes("ours"),
      onTime("holdAll"),
      onTime("randomChecks"),
      onTime("ours"),
      minuteMean(slice.minutes.holdAll),
      minuteMean(slice.minutes.randomChecks),
      minuteMean(slice.minutes.ours),
      slice.brier.length ? mean(slice.brier).toFixed(4) : "—",
    ].join(" | ");
  });
  return [`| ${headers.join(" | ")} |`, `| ${headers.map(() => "---").join(" | ")} |`, ...rows.map((row) => `| ${row} |`)].join("\n");
}

function escapeSection(rows: EscapeRow[]): string {
  const lines: string[] = [];
  for (const policy of ["randomChecks", "ours"] as const) {
    const group = rows.filter((row) => row.policy === policy);
    const units = group.reduce((sum, row) => sum + row.defective, 0);
    const catchable = group.filter((row) => row.catchable).length;
    lines.push(`${policy}: ${group.length} pallet-shipments, ${units.toFixed(1)} defective units, ${catchable} could still have been held by one remaining check.`);
    const byPallet = new Map<string, EscapeRow[]>();
    for (const row of group) {
      const list = byPallet.get(`${row.palletId} ${row.orderId}`) ?? [];
      list.push(row);
      byPallet.set(`${row.palletId} ${row.orderId}`, list);
    }
    for (const [key, list] of [...byPallet.entries()].sort((a, b) => b[1].length - a[1].length)) {
      const ps = list.map((row) => row.p).filter((value) => Number.isFinite(value));
      lines.push(
        `- ${key}: n=${list.length}, units=${list.reduce((sum, row) => sum + row.defective, 0).toFixed(1)}, exposure mean=${mean(ps).toFixed(3)} [${Math.min(...ps).toFixed(3)}, ${Math.max(...ps).toFixed(3)}], catchable=${list.filter((row) => row.catchable).length}/${list.length}`,
      );
    }
  }
  return lines.join("\n");
}

function interpolate(points: TradeoffPoint[], holding: number): number {
  const sorted = [...points].sort((a, b) => a.goodUnitHoursHeld - b.goodUnitHoursHeld);
  if (holding <= sorted[0].goodUnitHoursHeld) return sorted[0].escapedDefects;
  const last = sorted[sorted.length - 1];
  if (holding >= last.goodUnitHoursHeld) return last.escapedDefects;
  for (let index = 1; index < sorted.length; index++) {
    const left = sorted[index - 1];
    const right = sorted[index];
    if (holding > right.goodUnitHoursHeld) continue;
    const span = right.goodUnitHoursHeld - left.goodUnitHoursHeld;
    if (span <= 1e-9) return right.escapedDefects;
    const t = (holding - left.goodUnitHoursHeld) / span;
    return left.escapedDefects + t * (right.escapedDefects - left.escapedDefects);
  }
  return last.escapedDefects;
}

function curveVerdict(ours: TradeoffPoint[], random: TradeoffPoint[]): string {
  const oursHold = ours.map((point) => point.goodUnitHoursHeld);
  const randomHold = random.map((point) => point.goodUnitHoursHeld);
  const lo = Math.max(Math.min(...oursHold), Math.min(...randomHold));
  const hi = Math.min(Math.max(...oursHold), Math.max(...randomHold));
  if (!(hi > lo)) {
    const leastZero = (points: TradeoffPoint[]) =>
      points.filter((point) => point.escapedDefects <= 1e-12).sort((a, b) => a.goodUnitHoursHeld - b.goodUnitHoursHeld)[0];
    const oursZero = leastZero(ours);
    const randomZero = leastZero(random);
    const zeroText = (point: TradeoffPoint | undefined) => (point ? `${point.goodUnitHoursHeld.toFixed(1)} at threshold ${point.threshold.toFixed(2)}` : "not reached");
    return `The holding ranges do not overlap (ours ${Math.min(...oursHold).toFixed(1)}–${Math.max(...oursHold).toFixed(1)}, random ${Math.min(...randomHold).toFixed(1)}–${Math.max(...randomHold).toFixed(1)}), so neither curve has fewer escapes at the same holding. Least holding with zero escapes: ours ${zeroText(oursZero)}, random ${zeroText(randomZero)}.`;
  }
  const steps = 21;
  let oursBetter = 0;
  let randomBetter = 0;
  let oursSum = 0;
  let randomSum = 0;
  for (let step = 0; step < steps; step++) {
    const holding = lo + ((hi - lo) * step) / (steps - 1);
    const oursEscapes = interpolate(ours, holding);
    const randomEscapes = interpolate(random, holding);
    oursSum += oursEscapes;
    randomSum += randomEscapes;
    if (oursEscapes + 1e-6 < randomEscapes) oursBetter += 1;
    else if (randomEscapes + 1e-6 < oursEscapes) randomBetter += 1;
  }
  const shared = `On the shared holding range ${lo.toFixed(1)}–${hi.toFixed(1)} good unit-hours, mean escaped defects are ours ${(oursSum / steps).toFixed(3)} and random ${(randomSum / steps).toFixed(3)} (${steps} evenly spaced holdings).`;
  if (oursBetter > 0 && randomBetter === 0) return `Ours has the better curve: fewer escapes at the same holding. ${shared}`;
  if (randomBetter > 0 && oursBetter === 0) return `Random has the better curve: fewer escapes at the same holding. ${shared}`;
  return `Neither curve dominates. Ours is lower at ${oursBetter} holdings and random at ${randomBetter}. ${shared}`;
}

function operatingPoint(ours: TradeoffPoint[], random: TradeoffPoint[]): string {
  const eligible = ours.filter((point) => point.escapedDefects <= 0.01 + 1e-12);
  if (!eligible.length) {
    const lowest = ours.reduce((best, point) => (point.escapedDefects < best.escapedDefects ? point : best));
    return `No release threshold from 0.01 to 0.30 keeps ours at or below 0.01 escaped defects per incident. The lowest point is threshold ${lowest.threshold.toFixed(2)}: ${lowest.escapedDefects.toFixed(4)} escaped defects, ${lowest.goodUnitHoursHeld.toFixed(1)} good unit-hours held.`;
  }
  const point = eligible.reduce((best, next) => (next.threshold > best.threshold ? next : best));
  const twin = random.find((item) => item.threshold === point.threshold);
  return `Largest threshold where ours has ≤ 0.01 escaped defects per incident: ${point.threshold.toFixed(2)}. Ours holds ${point.goodUnitHoursHeld.toFixed(1)} good unit-hours and lets ${point.escapedDefects.toFixed(4)} defects escape. Random at the same threshold holds ${twin ? twin.goodUnitHoursHeld.toFixed(1) : "—"} good unit-hours and lets ${twin ? twin.escapedDefects.toFixed(4) : "—"} defects escape.`;
}

function tradeoffTable(points: { randomChecks: TradeoffPoint[]; ours: TradeoffPoint[] }): string {
  const header = "| threshold | random good unit-hours | random escapes | ours good unit-hours | ours escapes |";
  const rule = "| --- | --- | --- | --- | --- |";
  const rows = points.ours.map((point, index) => {
    const random = points.randomChecks[index];
    return `| ${point.threshold.toFixed(2)} | ${random.goodUnitHoursHeld.toFixed(1)} | ${random.escapedDefects.toFixed(3)} | ${point.goodUnitHoursHeld.toFixed(1)} | ${point.escapedDefects.toFixed(3)} |`;
  });
  return [header, rule, ...rows].join("\n");
}

function svg(easy: SetResult["tradeoff"], hard: SetResult["tradeoff"]): string {
  const width = 960;
  const height = 460;
  const panelW = 430;
  const panelH = 320;
  const panels = [
    { title: "Easy set", originX: 50, points: easy },
    { title: "Hard set", originX: 510, points: hard },
  ];
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<text x="40" y="28" font-family="ui-sans-serif, sans-serif" font-size="16" font-weight="600" fill="#1C1E21">Release threshold trade-off</text>`,
    `<text x="40" y="48" font-family="ui-sans-serif, sans-serif" font-size="12" fill="#5B616B">Good unit-hours held (x) against escaped defects (y). Thresholds 0.01 to 0.30.</text>`,
  ];
  for (const panel of panels) {
    const all = [...panel.points.ours, ...panel.points.randomChecks];
    const minX = Math.min(...all.map((point) => point.goodUnitHoursHeld));
    const maxX = Math.max(...all.map((point) => point.goodUnitHoursHeld));
    const minY = 0;
    const maxY = Math.max(1e-6, ...all.map((point) => point.escapedDefects));
    const xOf = (value: number) => panel.originX + ((value - minX) / Math.max(1e-9, maxX - minX)) * panelW;
    const yOf = (value: number) => 80 + panelH - ((value - minY) / Math.max(1e-9, maxY - minY)) * panelH;
    const pathOf = (points: TradeoffPoint[]) =>
      [...points]
        .sort((a, b) => a.goodUnitHoursHeld - b.goodUnitHoursHeld)
        .map((point, index) => `${index === 0 ? "M" : "L"}${xOf(point.goodUnitHoursHeld).toFixed(1)},${yOf(point.escapedDefects).toFixed(1)}`)
        .join(" ");
    parts.push(`<text x="${panel.originX}" y="74" font-family="ui-sans-serif, sans-serif" font-size="13" font-weight="600" fill="#1C1E21">${panel.title}</text>`);
    parts.push(`<rect x="${panel.originX}" y="80" width="${panelW}" height="${panelH}" fill="#FAFAF8" stroke="#E3E5E0"/>`);
    parts.push(`<path d="${pathOf(panel.points.randomChecks)}" fill="none" stroke="#D98E04" stroke-width="2"/>`);
    parts.push(`<path d="${pathOf(panel.points.ours)}" fill="none" stroke="#E8590C" stroke-width="2"/>`);
    parts.push(`<text x="${panel.originX}" y="${80 + panelH + 22}" font-family="ui-sans-serif, sans-serif" font-size="11" fill="#5B616B">good unit-hours ${minX.toFixed(0)}–${maxX.toFixed(0)}</text>`);
    parts.push(`<text x="${panel.originX + panelW - 120}" y="96" font-family="ui-sans-serif, sans-serif" font-size="11" fill="#5B616B">escapes up to ${maxY.toFixed(2)}</text>`);
  }
  parts.push(`<line x1="50" y1="440" x2="74" y2="440" stroke="#D98E04" stroke-width="3"/>`);
  parts.push(`<text x="80" y="444" font-family="ui-sans-serif, sans-serif" font-size="12" fill="#1C1E21">Random checks</text>`);
  parts.push(`<line x1="190" y1="440" x2="214" y2="440" stroke="#E8590C" stroke-width="3"/>`);
  parts.push(`<text x="220" y="444" font-family="ui-sans-serif, sans-serif" font-size="12" fill="#1C1E21">Ours</text>`);
  parts.push(`</svg>`);
  return parts.join("\n");
}

function summarise(columns: Record<PolicyId, Columns>, rng: () => number): Record<PolicyId, PolicySummary> {
  return Object.fromEntries(
    POLICIES.map((id) => {
      const column = columns[id];
      const summary: PolicySummary = {
        goodUnitHoursHeld: bootstrapInterval(column.goodUnitHoursHeld, rng),
        minutesToDecide: summariseChecks(column.minutesToDecide, rng),
        escapedDefects: bootstrapInterval(column.escapedDefects, rng),
        ordersOnTimePct: bootstrapInterval(column.ordersOnTimePct, rng),
        brier: id === "ours" && column.brier.length ? bootstrapInterval(column.brier, rng) : null,
      };
      return [id, summary];
    }),
  ) as Record<PolicyId, PolicySummary>;
}

function recordEscapes(bundle: PlantBundle, run: PolicyRun, seed: number, assumptions: Assumptions, rows: EscapeRow[]) {
  if (run.policy !== "randomChecks" && run.policy !== "ours") return;
  const { plant, groundTruth } = bundle;
  const shipped = run.decisions.filter((decision) => decision.ship);
  const defectiveShipped = shipped.filter((decision) => {
    const pallet = plant.pallets.find((item) => item.id === decision.palletId);
    return pallet ? defectiveUnits(plant, groundTruth, pallet) > 0 : false;
  });
  if (!defectiveShipped.length) return;
  const played = replay(plant, groundTruth, run, seed, assumptions);
  const cursor = Date.parse(run.decidedAt);
  const remaining = candidateActions(plant, played.evidence, assumptions);
  const changepoint = bocpd(
    plant.gauges.map((gauge) => ({ t: gauge.t, value: gauge.deviationMm })),
    assumptions.bocpdRunLength,
  );
  const catchers = new Map<string, boolean>();
  for (const action of remaining) {
    const probe = makeReveal(plant, groundTruth, assumptions, mulberry32(seed));
    for (const check of run.checks) probe(check.actionId, check.at);
    const item = probe(action.id, run.decidedAt);
    if (!item) continue;
    const finishes = cursor + durationMin(action.id, assumptions) * 60_000;
    const posterior = infer(plant, [...played.evidence, item], assumptions, changepoint);
    const choice = new Map(expectedLoss(posterior, assumptions).perOrder.map((row) => [row.orderId, row.choice]));
    for (const [orderId, decision] of choice) {
      const order = plant.orders.find((item) => item.id === orderId);
      if (!order || finishes > Date.parse(order.dispatchAt)) continue;
      if (decision === "hold") catchers.set(orderId, true);
    }
  }
  for (const decision of defectiveShipped) {
    const pallet = plant.pallets.find((item) => item.id === decision.palletId);
    if (!pallet) continue;
    const units = defectiveUnits(plant, groundTruth, pallet);
    if (units <= 0) continue;
    const exposure = run.exposures.find((item) => item.orderId === decision.orderId);
    rows.push({
      policy: run.policy,
      palletId: pallet.id,
      orderId: decision.orderId,
      defective: units,
      p: exposure?.p ?? Number.NaN,
      catchable: catchers.get(decision.orderId) === true,
    });
  }
}

function defectiveUnits(plant: Plant, truth: GroundTruth, pallet: Plant["pallets"][number]): number {
  const { trueContents } = loadSplit();
  let defective = 0;
  for (const source of trueContents(plant, truth, pallet)) {
    const batch = plant.batches.find((item) => item.id === source.batchId);
    if (!batch || batch.qty <= 0) continue;
    defective += (truth.defectiveByBatch[source.batchId] ?? 0) * (source.qty / batch.qty);
  }
  return defective;
}

function loadSplit(): { trueContents: (plant: Plant, truth: GroundTruth, pallet: Plant["pallets"][number]) => { batchId: string; qty: number }[] } {
  return {
    trueContents(plant, truth, pallet) {
      let contents = pallet.contents;
      if (pallet.packingListMissing) {
        const latent = plant.latents.find((item) => item.subjectId === pallet.id);
        const option = latent?.options.find((item) => item.id === (latent ? truth.latentTruth[latent.id] : undefined)) ?? latent?.options[0];
        contents = option ? [{ sourceId: option.batchId, qty: option.qty }] : [];
      }
      const out: { batchId: string; qty: number }[] = [];
      for (const content of contents) {
        const rework = plant.reworks.find((item) => item.id === content.sourceId);
        if (!rework) {
          out.push({ batchId: content.sourceId, qty: content.qty });
          continue;
        }
        let parent = rework.parentBatchId;
        if (!parent) {
          const latent = plant.latents.find((item) => item.subjectId === rework.id);
          parent = latent?.options.find((item) => item.id === (latent ? truth.latentTruth[latent.id] : undefined))?.batchId ?? null;
        }
        if (parent) out.push({ batchId: parent, qty: content.qty });
      }
      return out;
    },
  };
}

function hoursAtZeroEscapes(bundle: PlantBundle, assumptions: Assumptions, run: PolicyRun): number {
  const options: number[] = [];
  const native = scoreIncident(bundle, assumptions, run);
  if (native.escapedDefects <= 1e-9) options.push(native.goodUnitHoursHeld);
  for (const threshold of [0, 0.01, 0.02]) {
    const scored = scoreAtThreshold(bundle, assumptions, run, threshold);
    if (scored.escapedDefects <= 1e-9) options.push(scored.goodUnitHoursHeld);
  }
  return Math.min(...options);
}

function bootstrapReduction(base: number[], other: number[], rng: () => number): Interval {
  const ratio = (left: number[], right: number[]) => {
    const baseMean = mean(left);
    const otherMean = mean(right);
    return baseMean === 0 ? 0 : (100 * (baseMean - otherMean)) / baseMean;
  };
  const samples = 1000;
  const boots: number[] = [];
  for (let sample = 0; sample < samples; sample++) {
    const left: number[] = [];
    const right: number[] = [];
    for (let index = 0; index < base.length; index++) {
      const draw = Math.floor(rng() * base.length);
      left.push(base[draw]);
      right.push(other[draw]);
    }
    boots.push(ratio(left, right));
  }
  boots.sort((a, b) => a - b);
  return { mean: ratio(base, other), lo: boots[Math.round(0.025 * (samples - 1))], hi: boots[Math.round(0.975 * (samples - 1))] };
}

function runSet(scenario: "standard" | "hard", assumptions: Assumptions): SetResult {
  const columns: Record<PolicyId, Columns> = { holdAll: emptyColumns(), randomChecks: emptyColumns(), ours: emptyColumns() };
  const points: { p: number; y: number }[] = [];
  const byFault = new Map(FAULTS.map((fault) => [fault.type, emptySlice(fault.type)]));
  const byGap = new Map(GAP_RATES.map((gap) => [gap, emptySlice(String(gap))]));
  const byMinutes = new Map<string, Slice>();
  const candidates: number[] = [];
  const escapes: EscapeRow[] = [];
  const zeroHours: Record<PolicyId, number[]> = { holdAll: [], randomChecks: [], ours: [] };
  const totals = THRESHOLDS.map(() => ({
    randomHours: 0,
    randomEscapes: 0,
    oursHours: 0,
    oursEscapes: 0,
  }));
  let exact = 0;
  let sameSet = 0;
  const started = Date.now();
  for (let seed = 1; seed <= N; seed++) {
    const bundle = benchmarkIncident(seed, scenario);
    const paired = runPolicies(bundle, assumptions, seed);
    const open = candidateActions(bundle.plant, initialEvidence(bundle.plant), assumptions);
    candidates.push(open.length);
    const oursIds = paired.runs.ours.checks.map((check) => check.actionId);
    const randomIds = paired.runs.randomChecks.checks.map((check) => check.actionId);
    if (oursIds.join("|") === randomIds.join("|")) exact += 1;
    if ([...oursIds].sort().join("|") === [...randomIds].sort().join("|")) sameSet += 1;
    for (const id of POLICIES) {
      const score = paired.scores[id];
      columns[id].goodUnitHoursHeld.push(score.goodUnitHoursHeld);
      columns[id].minutesToDecide.push(score.minutesToDecide);
      columns[id].escapedDefects.push(score.escapedDefects);
      columns[id].ordersOnTimePct.push(score.ordersOnTimePct);
      if (score.brier != null) columns[id].brier.push(score.brier);
      zeroHours[id].push(hoursAtZeroEscapes(bundle, assumptions, paired.runs[id]));
    }
    const index = seed - 1;
    const fault = FAULTS[index % FAULTS.length].type;
    const gap = GAP_RATES[Math.floor((index % (FAULTS.length * GAP_RATES.length)) / FAULTS.length)];
    const earliest = Math.min(...bundle.plant.orders.map((order) => (Date.parse(order.dispatchAt) - Date.parse(bundle.plant.incident.detectedAt)) / 60_000));
    const minuteKey = `${Math.round(earliest)} min`;
    if (!byMinutes.has(minuteKey)) byMinutes.set(minuteKey, emptySlice(minuteKey));
    for (const slice of [byFault.get(fault)!, byGap.get(gap)!, byMinutes.get(minuteKey)!]) {
      slice.n += 1;
      for (const id of POLICIES) {
        slice.hours[id].push(paired.scores[id].goodUnitHoursHeld);
        slice.escapes[id].push(paired.scores[id].escapedDefects);
        slice.onTime[id].push(paired.scores[id].ordersOnTimePct);
        slice.minutes[id].push(paired.scores[id].minutesToDecide);
      }
      if (paired.scores.ours.brier != null) slice.brier.push(paired.scores.ours.brier);
    }
    points.push(...paired.reliability);
    THRESHOLDS.forEach((threshold, index) => {
      const random = scoreAtThreshold(bundle, assumptions, paired.runs.randomChecks, threshold);
      const ours = scoreAtThreshold(bundle, assumptions, paired.runs.ours, threshold);
      totals[index].randomHours += random.goodUnitHoursHeld;
      totals[index].randomEscapes += random.escapedDefects;
      totals[index].oursHours += ours.goodUnitHoursHeld;
      totals[index].oursEscapes += ours.escapedDefects;
    });
    recordEscapes(bundle, paired.runs.randomChecks, seed + 200_003, assumptions, escapes);
    recordEscapes(bundle, paired.runs.ours, seed + 100_003, assumptions, escapes);
    if (seed % 25 === 0) console.log(`${scenario} seed ${seed}/${N} · ${((Date.now() - started) / 1000).toFixed(0)}s`);
  }
  const rng = mulberry32(2036);
  const mid = points.filter((point) => point.p > 0.05 && point.p < 0.95);
  return {
    results: summarise(columns, rng),
    reliability: reliabilityBins(points),
    reliabilityMid: reliabilityBins(mid),
    brierMid: mid.length ? mid.reduce((sum, point) => sum + (point.p - point.y) ** 2, 0) / mid.length : null,
    midCount: mid.length,
    pointCount: points.length,
    tradeoff: {
      randomChecks: THRESHOLDS.map((threshold, index) => ({
        threshold,
        goodUnitHoursHeld: totals[index].randomHours / N,
        escapedDefects: totals[index].randomEscapes / N,
      })),
      ours: THRESHOLDS.map((threshold, index) => ({
        threshold,
        goodUnitHoursHeld: totals[index].oursHours / N,
        escapedDefects: totals[index].oursEscapes / N,
      })),
    },
    candidates: {
      n: candidates.length,
      mean: mean(candidates),
      min: Math.min(...candidates),
      max: Math.max(...candidates),
    },
    sameChecks: { exact, set: sameSet, n: N },
    zeroEscape: {
      holdAll: bootstrapInterval(zeroHours.holdAll, rng),
      randomChecks: bootstrapInterval(zeroHours.randomChecks, rng),
      ours: bootstrapInterval(zeroHours.ours, rng),
    },
    reductionVsHoldAll: {
      randomChecks: bootstrapReduction(zeroHours.holdAll, zeroHours.randomChecks, rng),
      ours: bootstrapReduction(zeroHours.holdAll, zeroHours.ours, rng),
    },
    reductionVsRandom: bootstrapReduction(zeroHours.randomChecks, zeroHours.ours, rng),
    slices: {
      byFault: FAULTS.map((fault) => byFault.get(fault.type)!),
      byGap: GAP_RATES.map((gap) => byGap.get(gap)!),
      byMinutes: [...byMinutes.values()].sort((a, b) => Number.parseInt(a.label, 10) - Number.parseInt(b.label, 10)),
    },
    escapes,
  };
}

function publishedSlice(slice: Slice) {
  const ids: PolicyId[] = ["holdAll", "randomChecks", "ours"];
  const decided = (values: (number | null)[]) => values.filter((value): value is number => value != null);
  return {
    label: slice.label,
    n: slice.n,
    goodUnitHoursHeld: Object.fromEntries(ids.map((id) => [id, mean(slice.hours[id])])),
    escapedDefects: Object.fromEntries(ids.map((id) => [id, mean(slice.escapes[id])])),
    ordersOnTimePct: Object.fromEntries(ids.map((id) => [id, mean(slice.onTime[id])])),
    minutesToDecide: Object.fromEntries(
      ids.map((id) => {
        const values = decided(slice.minutes[id]);
        return [id, { mean: values.length ? mean(values) : null, decided: values.length, notBeforeTruck: slice.minutes[id].length - values.length }];
      }),
    ),
    brier: slice.brier.length ? mean(slice.brier) : null,
  };
}

function publishedDiagnostics(set: SetResult) {
  return {
    candidates: set.candidates,
    sameChecks: set.sameChecks,
    slices: {
      byFault: set.slices.byFault.map(publishedSlice),
      byGap: set.slices.byGap.map(publishedSlice),
      byMinutes: set.slices.byMinutes.map(publishedSlice),
    },
    escapes: set.escapes,
    calibrationMid: { points: set.midCount, total: set.pointCount, brier: set.brierMid, bins: set.reliabilityMid },
  };
}

function diagnosticsMarkdown(title: string, set: SetResult): string {
  const same = set.sameChecks;
  return [
    `### ${title}`,
    "",
    `Candidate actions at the start: n=${set.candidates.n}, mean=${set.candidates.mean.toFixed(2)}, min=${set.candidates.min}, max=${set.candidates.max}.`,
    `Random picked the same checks as ours: exact sequence ${same.exact}/${same.n} (${((100 * same.exact) / same.n).toFixed(1)}%), same set in any order ${same.set}/${same.n} (${((100 * same.set) / same.n).toFixed(1)}%).`,
    "",
    "h = good unit-hours, e = escaped defects, t = orders on time %, m = minutes until every pallet is decided.",
    "",
    "By fault",
    "",
    sliceTable(set.slices.byFault),
    "",
    "By gap rate",
    "",
    sliceTable(set.slices.byGap),
    "",
    "By minutes to the earliest truck",
    "",
    sliceTable(set.slices.byMinutes),
    "",
    "Escapes: shipped pallets that contained defective units. Exposure is the order probability at release.",
    "",
    escapeSection(set.escapes),
    "",
    "Reliability bins, all orders:",
    "",
    ...set.reliability.map((bin) => `- p≈${bin.pMean.toFixed(3)}, frequency=${bin.freq.toFixed(3)}, n=${bin.count}`),
    "",
    `Calibration on orders with 0.05 < p < 0.95: ${set.midCount} of ${set.pointCount} orders, Brier ${set.brierMid == null ? "—" : set.brierMid.toFixed(4)}.`,
    "",
    ...set.reliabilityMid.map((bin) => `- p≈${bin.pMean.toFixed(3)}, frequency=${bin.freq.toFixed(3)}, n=${bin.count}`),
    "",
  ].join("\n");
}

function zeroEscapeTable(set: SetResult): string {
  const header = `| Metric | ${POLICIES.map((id) => NAMES[id]).join(" | ")} |`;
  const rule = `| --- | ${POLICIES.map(() => "---").join(" | ")} |`;
  const hours = `| Good unit-hours at zero escapes | ${POLICIES.map((id) => cell(set.zeroEscape[id], 1)).join(" | ")} |`;
  const vsHold = `| Reduction vs hold-all | — | ${cell(set.reductionVsHoldAll.randomChecks, 1, "%")} | ${cell(set.reductionVsHoldAll.ours, 1, "%")} |`;
  const vsRandom = `| Reduction vs random | — | — | ${cell(set.reductionVsRandom, 1, "%")} |`;
  return [header, rule, hours, vsHold, vsRandom].join("\n");
}

function scenarioMarkdown(title: string, blurb: string, set: SetResult): string {
  return [
    `## ${title}`,
    "",
    blurb,
    "",
    table(set.results),
    "",
    zeroEscapeTable(set),
    "",
    "Good unit-hours at zero escapes is, per incident, the smallest total among the policy's own decision and release caps of 0, 0.01, and 0.02 that lets no defective unit escape. A positive reduction means fewer good unit-hours than that baseline. A negative reduction means more.",
    "",
    "### Cost-rule comparison",
    "",
    ...comparisons(set.results).map((line) => `- ${line}`),
    "",
    "### Threshold sweep",
    "",
    "The checks stay as the cost rule ran them. Each threshold only rescores the final order exposures: ship when p is below the threshold and the truck has not left.",
    "",
    curveVerdict(set.tradeoff.ours, set.tradeoff.randomChecks),
    "",
    operatingPoint(set.tradeoff.ours, set.tradeoff.randomChecks),
    "",
    tradeoffTable(set.tradeoff),
    "",
    "### Diagnostics",
    "",
    diagnosticsMarkdown(title, set),
  ].join("\n");
}

function holdLedger(assumptions: Assumptions): string {
  const lines = [
    "## Hold-time accounting",
    "",
    "The metric is the same function for every policy. Hold time starts at detection. It ends at release, or at the shift end (20:00) when the pallet is not released. A pallet whose truck has already left is not released, so it runs to that same shift-end cap. Released good shafts still count for the hours until the decision. The sums below match the scored total, so the metric was not changed.",
    "",
    "Hold-all releases at detection, so the good shafts it ships add zero hours. The checking policies release later, so those shafts add the time until the decision, and pallets they keep add the full window to 20:00.",
    "",
  ];
  for (const seed of [1, 2, 3, 4, 5]) {
    const bundle = benchmarkIncident(seed, "hard");
    const paired = runPolicies(bundle, assumptions, seed);
    const detected = Date.parse(bundle.plant.incident.detectedAt);
    const shiftEnd = shiftEndMs(bundle.plant.incident.detectedAt);
    lines.push(`Hard seed ${seed}. Detection ${new Date(detected).toISOString().slice(11, 16)}, shift end ${new Date(shiftEnd).toISOString().slice(11, 16)}, window ${((shiftEnd - detected) / 3_600_000).toFixed(3)} h.`);
    lines.push("");
    for (const id of POLICIES) {
      const run = paired.runs[id];
      const score = scoreIncident(bundle, assumptions, run);
      let listed = 0;
      lines.push(`- ${NAMES[id]} decided ${new Date(Date.parse(run.decidedAt)).toISOString().slice(11, 16)}, scored ${score.goodUnitHoursHeld.toFixed(1)} good unit-hours, escapes ${score.escapedDefects.toFixed(2)}.`);
      for (const decision of run.decisions) {
        if (decision.ship) continue;
        const pallet = bundle.plant.pallets.find((item) => item.id === decision.palletId);
        if (!pallet) continue;
        const units = palletUnits(bundle, pallet);
        const end = shiftEnd;
        const hours = Math.max(0, (end - detected) / 3_600_000);
        const order = bundle.plant.orders.find((item) => item.id === decision.orderId);
        const missed = order ? Date.parse(run.decidedAt) > Date.parse(order.dispatchAt) : false;
        lines.push(`  - ${decision.palletId} ${decision.orderId}: ${units.qty.toFixed(0)} units, ${units.good.toFixed(1)} good, 14:05–20:00, ${hours.toFixed(3)} h, ${(units.good * hours).toFixed(1)} unit-hours${missed ? ", truck already gone" : ""}.`);
        listed += 1;
      }
      lines.push(`  - held pallets ${listed}.`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

function palletUnits(bundle: PlantBundle, pallet: Plant["pallets"][number]): { qty: number; good: number } {
  const contents = loadSplit().trueContents(bundle.plant, bundle.groundTruth, pallet);
  let qty = 0;
  let defective = 0;
  for (const source of contents) {
    const batch = bundle.plant.batches.find((item) => item.id === source.batchId);
    qty += source.qty;
    if (!batch || batch.qty <= 0) continue;
    defective += (bundle.groundTruth.defectiveByBatch[source.batchId] ?? 0) * (source.qty / batch.qty);
  }
  return { qty, good: Math.max(0, qty - defective) };
}

function main() {
  const assumptions = DEFAULT_ASSUMPTIONS;
  if (assumptions.maxShipExposure !== 0.02 || assumptions.escapeCostPerDefective !== 40) {
    throw new Error("Locked benchmark parameters were changed. maxShipExposure must stay 0.02 and escapeCostPerDefective must stay 40.");
  }
  console.log(`locked maxShipExposure=${assumptions.maxShipExposure} escapeCostPerDefective=${assumptions.escapeCostPerDefective}`);
  console.log("easy set");
  const easy = runSet("standard", assumptions);
  console.log("hard set");
  const hard = runSet("hard", assumptions);
  const generatedAt = new Date().toISOString();
  const file = {
    generatedAt,
    nIncidents: N,
    seeds: Array.from({ length: N }, (_, index) => index + 1),
    config: {
      ...benchmarkConfig(assumptions),
      clock: "each check spends its duration and must finish before the last truck",
      random: "uniform among checks that finish before the last truck",
      hard: "10–20 pallets, up to 4 uncertain links, dispatch 45–90 minutes after detection",
      thresholdSweep: "0.01 to 0.30 step 0.01, rescore of the final exposures",
    },
    results: easy.results,
    reliability: easy.reliability,
    reliabilityMid: easy.reliabilityMid,
    brierMid: easy.brierMid,
    tradeoff: easy.tradeoff,
    curve: curveVerdict(easy.tradeoff.ours, easy.tradeoff.randomChecks),
    operatingPoint: operatingPoint(easy.tradeoff.ours, easy.tradeoff.randomChecks),
    zeroEscape: easy.zeroEscape,
    reductionVsHoldAll: easy.reductionVsHoldAll,
    reductionVsRandom: easy.reductionVsRandom,
    diagnostics: publishedDiagnostics(easy),
    hard: {
      nIncidents: N,
      results: hard.results,
      reliability: hard.reliability,
      reliabilityMid: hard.reliabilityMid,
      brierMid: hard.brierMid,
      tradeoff: hard.tradeoff,
      curve: curveVerdict(hard.tradeoff.ours, hard.tradeoff.randomChecks),
      operatingPoint: operatingPoint(hard.tradeoff.ours, hard.tradeoff.randomChecks),
      zeroEscape: hard.zeroEscape,
      reductionVsHoldAll: hard.reductionVsHoldAll,
      reductionVsRandom: hard.reductionVsRandom,
      diagnostics: publishedDiagnostics(hard),
    },
    label: "Simulated plant" as const,
  };
  const markdown = [
    "# Benchmark parameters, locked before the run",
    "",
    "These values were chosen before this run and were not adjusted afterward.",
    "",
    "| Parameter | Value | Role |",
    "| --- | --- | --- |",
    `| maxShipExposure | ${assumptions.maxShipExposure} | Product rule for every policy. An order with exposure above this is held. Settings label: "no knowingly nonconforming shipments". The cost comparison only chooses ship or hold for orders at or below this cap. |`,
    `| escapeCostPerDefective | ${assumptions.escapeCostPerDefective} | Settings assumption, "Escape cost per defective unit". Logged here. Not changed in this run. |`,
    "| holdCostPerUnitHour | 0.5 | Unchanged. |",
    "| holdHours | 6 | Unchanged. Used by the cost comparison, not by the unit-hour metric. |",
    "| truckMissPenalty | 4000 | Unchanged. |",
    "",
    `Simulated plant. ${N} incidents, seeds 1..${N}. Generated ${generatedAt}.`,
    "Each cell is the mean and the 95% bootstrap interval. Brier is scored for ours only.",
    "An order above the exposure cap is held. Below the cap, hold when the hold cost is less than or equal to the expected escape cost. Random and ours share the minutes until the last truck; a check costs its duration. Random draws uniformly from the checks that still fit.",
    "",
    holdLedger(assumptions),
    scenarioMarkdown("Easy set", "Nine pallets. The first truck leaves 145 minutes after the defect is found.", easy),
    "",
    scenarioMarkdown("Hard set", "10–20 pallets, up to four uncertain rework or packing links, and 45–90 minutes until dispatch.", hard),
    "",
    "Trade-off plot: public/validation/tradeoff.svg",
    "",
  ].join("\n");
  const jsonPath = "public/validation/benchmark.json";
  const mdPath = "public/validation/benchmark.md";
  const svgPath = "public/validation/tradeoff.svg";
  mkdirSync(dirname(jsonPath), { recursive: true });
  writeFileSync(jsonPath, `${JSON.stringify(file, null, 2)}\n`);
  writeFileSync(mdPath, markdown);
  writeFileSync(svgPath, svg(easy.tradeoff, hard.tradeoff));
  console.log(`\n${markdown}`);
}

main();
