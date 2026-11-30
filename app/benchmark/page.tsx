import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { ReliabilityDiagram } from "@/components/charts/ReliabilityDiagram";
import { IncidentHeader } from "@/components/incident/IncidentHeader";
import { SimBadge } from "@/components/ui/Mark";
import type { BenchmarkFile, Interval, PolicyId, PolicySummary } from "@/lib/bench/metrics";

export const dynamic = "force-dynamic";

const ORDER: PolicyId[] = ["holdAll", "randomChecks", "ours"];
const NAME: Record<PolicyId, string> = { holdAll: "Hold all", randomChecks: "Random checks", ours: "Ours" };
const COLOR: Record<PolicyId, string> = { holdAll: "#5B616B", randomChecks: "#D98E04", ours: "#E8590C" };

function load(): BenchmarkFile | null {
  try {
    const file = path.join(process.cwd(), "public/validation/benchmark.json");
    if (!fs.existsSync(file)) return null;
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as BenchmarkFile;
    if (parsed.label !== "Simulated plant" || !parsed.results?.ours || !parsed.results.holdAll || !parsed.results.randomChecks) return null;
    return parsed;
  } catch {
    return null;
  }
}

function formatInterval(interval: Interval, digits: number, suffix = ""): string {
  return `${interval.mean.toFixed(digits)}${suffix} [${interval.lo.toFixed(digits)}, ${interval.hi.toFixed(digits)}]`;
}

function checksText(summary: PolicySummary["checksToIsolate"]): string {
  if (summary.mean == null || summary.lo == null || summary.hi == null) return "not isolated";
  const base = `${summary.mean.toFixed(2)} [${summary.lo.toFixed(2)}, ${summary.hi.toFixed(2)}]`;
  return summary.notIsolated > 0 ? `${base}; ${summary.notIsolated} not isolated` : base;
}

export default function BenchmarkPage() {
  const report = load();
  return (
    <div>
      <IncidentHeader id="demo" active="Benchmark" />
      <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-6 sm:px-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">SIMULATED PLANT</p>
            <h1 className="m-0 text-[32px] font-semibold tracking-[-0.02em]">Benchmark</h1>
            <p className="mt-1 max-w-2xl text-[15px] text-[#4A505B]">
              Hold every pallet that shares the failed part&apos;s steel lot or shift, the same number of checks drawn at random, and the expected-cost planner. Ground truth is used only to score them.
            </p>
          </div>
          <SimBadge />
        </div>
        {!report && <p className="text-[15px]">Not yet run: pnpm bench</p>}
        {report && <Report report={report} />}
        <Link href="/incident/demo" className="text-[14px] font-semibold">Back to the live incident</Link>
      </main>
    </div>
  );
}

function Report({ report }: { report: BenchmarkFile }) {
  const rows: { label: string; digits: number; value: (summary: PolicySummary) => string; chart: (summary: PolicySummary) => Interval | null }[] = [
    { label: "Good units held (unit-hours)", digits: 1, value: (summary) => formatInterval(summary.goodUnitHoursHeld, 1), chart: (summary) => summary.goodUnitHoursHeld },
    { label: "Checks to isolate the cause", digits: 2, value: (summary) => checksText(summary.checksToIsolate), chart: (summary) => (summary.checksToIsolate.mean == null ? null : { mean: summary.checksToIsolate.mean, lo: summary.checksToIsolate.lo ?? summary.checksToIsolate.mean, hi: summary.checksToIsolate.hi ?? summary.checksToIsolate.mean }) },
    { label: "Escaped defective units", digits: 2, value: (summary) => formatInterval(summary.escapedDefects, 2), chart: (summary) => summary.escapedDefects },
    { label: "Orders shipped on time", digits: 1, value: (summary) => formatInterval(summary.ordersOnTimePct, 1, "%"), chart: (summary) => summary.ordersOnTimePct },
    { label: "Brier", digits: 3, value: (summary) => (summary.brier ? formatInterval(summary.brier, 3) : "—"), chart: (summary) => summary.brier },
  ];
  return (
    <>
      <p className="m-0 font-mono text-[12px] text-faint">
        {report.label} · {report.nIncidents} incidents · seeds {report.seeds[0]}..{report.seeds[report.seeds.length - 1]} · {report.generatedAt}
      </p>
      <div className="overflow-x-auto rounded-panel border border-line">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead className="bg-panel text-[13px] font-semibold tracking-[0.04em] text-muted">
            <tr>
              <th className="px-3 py-2">Metric</th>
              {ORDER.map((id) => (
                <th key={id} className="px-3 py-2">{NAME[id]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th className="px-3 py-3 text-left font-medium">{row.label}</th>
                {ORDER.map((id) => (
                  <td key={id} className="px-3 py-3 font-mono text-[13px]">{row.value(report.results[id])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-[13px] text-muted">Each cell is the mean across incidents and the 95% bootstrap interval. Checks average only the incidents whose top hypothesis reached 0.95. Brier is the planner&apos;s final order exposures against whether the order truly contained a defective shaft.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => (
          <Bars key={row.label} title={row.label} rows={ORDER.map((id) => ({ id, interval: row.chart(report.results[id]) }))} />
        ))}
      </div>
      <ReliabilityDiagram bins={report.reliability} brier={report.results.ours.brier?.mean} />
    </>
  );
}

function Bars({ title, rows }: { title: string; rows: { id: PolicyId; interval: Interval | null }[] }) {
  const present = rows.filter((row): row is { id: PolicyId; interval: Interval } => row.interval != null);
  const max = Math.max(1e-9, ...present.map((row) => row.interval.hi));
  return (
    <section className="rounded-panel border border-line bg-white p-4">
      <h2 className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">{title.toUpperCase()}</h2>
      {present.length === 0 && <p className="mb-0 mt-3 text-[14px]">not isolated</p>}
      <div className="mt-3 flex flex-col gap-3">
        {rows.map((row) => (
          <div key={row.id} className="grid grid-cols-[7.5rem_1fr] items-center gap-3">
            <span className="text-[14px]">{NAME[row.id]}</span>
            {row.interval ? (
              <svg viewBox="0 0 100 16" className="h-6 w-full" role="img" aria-label={`${NAME[row.id]} ${row.interval.mean.toFixed(2)}`}>
                <line x1={(row.interval.lo / max) * 100} x2={(row.interval.hi / max) * 100} y1="8" y2="8" stroke={COLOR[row.id]} strokeWidth="1.5" />
                <rect x="0" y="4" width={Math.max(0.8, (row.interval.mean / max) * 100)} height="8" fill={COLOR[row.id]} rx="1" />
              </svg>
            ) : (
              <span className="font-mono text-[12px] text-faint">—</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
