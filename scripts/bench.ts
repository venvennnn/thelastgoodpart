import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { DEFAULT_ASSUMPTIONS } from "../lib/assumptions";
import {
  benchmarkConfig,
  benchmarkIncident,
  bootstrapInterval,
  reliabilityBins,
  runPolicies,
  summariseChecks,
  type Interval,
  type PolicySummary,
} from "../lib/bench/metrics";
import { mulberry32 } from "../lib/math";
import type { PolicyId } from "../lib/bench/policies";

const N = 500;
const POLICIES: PolicyId[] = ["holdAll", "randomChecks", "ours"];
const NAMES: Record<PolicyId, string> = {
  holdAll: "Hold all",
  randomChecks: "Random checks",
  ours: "Ours",
};

interface Columns {
  goodUnitHoursHeld: number[];
  checksToIsolate: (number | null)[];
  escapedDefects: number[];
  ordersOnTimePct: number[];
  brier: number[];
}

function empty(): Columns {
  return { goodUnitHoursHeld: [], checksToIsolate: [], escapedDefects: [], ordersOnTimePct: [], brier: [] };
}

function cell(interval: Interval, digits: number, suffix = ""): string {
  return `${interval.mean.toFixed(digits)}${suffix} [${interval.lo.toFixed(digits)}, ${interval.hi.toFixed(digits)}]`;
}

function checksCell(summary: PolicySummary["checksToIsolate"]): string {
  if (summary.mean == null || summary.lo == null || summary.hi == null) return "not isolated";
  const base = `${summary.mean.toFixed(2)} [${summary.lo.toFixed(2)}, ${summary.hi.toFixed(2)}]`;
  return summary.notIsolated > 0 ? `${base}; ${summary.notIsolated} not isolated` : base;
}

function brierCell(summary: PolicySummary): string {
  return summary.brier ? cell(summary.brier, 3) : "—";
}

function markdown(results: Record<PolicyId, PolicySummary>, generatedAt: string): string {
  const header = `| Metric | ${POLICIES.map((id) => NAMES[id]).join(" | ")} |`;
  const rule = `| --- | ${POLICIES.map(() => "---").join(" | ")} |`;
  const rows: [string, (summary: PolicySummary) => string][] = [
    ["Good units held (unit-hours)", (summary) => cell(summary.goodUnitHoursHeld, 1)],
    ["Checks to isolate the cause", (summary) => checksCell(summary.checksToIsolate)],
    ["Escaped defective units", (summary) => cell(summary.escapedDefects, 2)],
    ["Orders shipped on time", (summary) => cell(summary.ordersOnTimePct, 1, "%")],
    ["Brier", (summary) => brierCell(summary)],
  ];
  const body = rows.map(([label, format]) => `| ${label} | ${POLICIES.map((id) => format(results[id])).join(" | ")} |`);
  return [
    `Simulated plant. ${N} incidents, seeds 1..${N}. Generated ${generatedAt}.`,
    "Each cell is the mean and the 95% bootstrap interval. Brier is scored for ours only.",
    "",
    header,
    rule,
    ...body,
    "",
  ].join("\n");
}

function surprises(results: Record<PolicyId, PolicySummary>): string[] {
  const lines: string[] = [];
  const lower: [string, number, number][] = [
    ["Good units held (unit-hours)", results.randomChecks.goodUnitHoursHeld.mean, results.ours.goodUnitHoursHeld.mean],
    ["Escaped defective units", results.randomChecks.escapedDefects.mean, results.ours.escapedDefects.mean],
  ];
  for (const [label, random, model] of lower) {
    if (random + 1e-6 < model) lines.push(`random is lower than ours on ${label}: ${random.toFixed(3)} vs ${model.toFixed(3)}`);
  }
  if (results.randomChecks.ordersOnTimePct.mean > results.ours.ordersOnTimePct.mean + 1e-6) {
    lines.push(
      `random is higher than ours on Orders shipped on time: ${results.randomChecks.ordersOnTimePct.mean.toFixed(2)} vs ${results.ours.ordersOnTimePct.mean.toFixed(2)}`,
    );
  }
  const randomChecks = results.randomChecks.checksToIsolate;
  const ourChecks = results.ours.checksToIsolate;
  if (randomChecks.mean != null && ourChecks.mean != null && randomChecks.mean + 1e-6 < ourChecks.mean) {
    lines.push(
      `random isolates in fewer checks among the incidents it isolates: ${randomChecks.mean.toFixed(2)} vs ${ourChecks.mean.toFixed(2)} (not isolated: random ${randomChecks.notIsolated}, ours ${ourChecks.notIsolated})`,
    );
  }
  if (randomChecks.notIsolated < ourChecks.notIsolated) {
    lines.push(`random left fewer incidents unisolated: ${randomChecks.notIsolated} vs ours ${ourChecks.notIsolated}`);
  }
  return lines;
}

function main() {
  const columns: Record<PolicyId, Columns> = { holdAll: empty(), randomChecks: empty(), ours: empty() };
  const points: { p: number; y: number }[] = [];
  const seeds = Array.from({ length: N }, (_, index) => index + 1);
  const started = Date.now();
  for (const seed of seeds) {
    const paired = runPolicies(benchmarkIncident(seed), DEFAULT_ASSUMPTIONS, seed);
    for (const id of POLICIES) {
      const score = paired.scores[id];
      columns[id].goodUnitHoursHeld.push(score.goodUnitHoursHeld);
      columns[id].checksToIsolate.push(score.checksToIsolate);
      columns[id].escapedDefects.push(score.escapedDefects);
      columns[id].ordersOnTimePct.push(score.ordersOnTimePct);
      if (score.brier != null) columns[id].brier.push(score.brier);
    }
    points.push(...paired.reliability);
    if (seed % 25 === 0) {
      const elapsed = ((Date.now() - started) / 1000).toFixed(0);
      console.log(`seed ${seed}/${N} · ${elapsed}s`);
    }
  }

  const rng = mulberry32(2036);
  const results = Object.fromEntries(
    POLICIES.map((id) => {
      const column = columns[id];
      const summary: PolicySummary = {
        goodUnitHoursHeld: bootstrapInterval(column.goodUnitHoursHeld, rng),
        checksToIsolate: summariseChecks(column.checksToIsolate, rng),
        escapedDefects: bootstrapInterval(column.escapedDefects, rng),
        ordersOnTimePct: bootstrapInterval(column.ordersOnTimePct, rng),
        brier: id === "ours" && column.brier.length ? bootstrapInterval(column.brier, rng) : null,
      };
      return [id, summary];
    }),
  ) as Record<PolicyId, PolicySummary>;

  const generatedAt = new Date().toISOString();
  const file = {
    generatedAt,
    nIncidents: N,
    seeds,
    config: benchmarkConfig(DEFAULT_ASSUMPTIONS),
    results,
    reliability: reliabilityBins(points),
    label: "Simulated plant" as const,
  };
  const jsonPath = "public/validation/benchmark.json";
  const mdPath = "public/validation/benchmark.md";
  mkdirSync(dirname(jsonPath), { recursive: true });
  writeFileSync(jsonPath, `${JSON.stringify(file, null, 2)}\n`);
  const table = markdown(results, generatedAt);
  writeFileSync(mdPath, table);
  console.log(`\n${table}`);
  const notes = surprises(results);
  if (notes.length === 0) console.log("No metric where random beats ours.");
  else for (const note of notes) console.log(`surprise: ${note}`);
}

main();
