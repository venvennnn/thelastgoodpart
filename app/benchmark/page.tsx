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

function minutesText(summary: PolicySummary["minutesToDecide"]): string {
  if (summary.mean == null || summary.lo == null || summary.hi == null) return "not decided before the truck";
  const base = `${summary.mean.toFixed(1)} [${summary.lo.toFixed(1)}, ${summary.hi.toFixed(1)}]`;
  return summary.notBeforeTruck > 0 ? `${base}; ${summary.notBeforeTruck} not decided before the truck` : base;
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
              Hold every pallet that shares the failed part&apos;s steel lot or shift, checks drawn at random under the same minutes-until-dispatch budget, and the expected-cost planner. Ground truth is used only to score them.
            </p>
          </div>
          <SimBadge />
        </div>
        {!report && <p className="text-[15px]">Not yet run: pnpm bench</p>}
        {report && <Report report={report} title="Easy set" results={report.results} />}
        {report?.hard && <Report report={report} title="Hard set" results={report.hard.results} />}
        {report?.tradeoff && (
          <figure className="rounded-panel border border-line bg-white p-4">
            <img src="/validation/tradeoff.svg" alt="Trade-off of good unit-hours held against escaped defects for random checks and the planner" className="w-full" />
            {report.curve && <p className="mb-0 mt-3 text-[14px]">{report.curve}</p>}
            {report.operatingPoint && <p className="mb-0 mt-2 text-[14px]">{report.operatingPoint}</p>}
            {report.hard?.curve && <p className="mb-0 mt-2 text-[14px]">Hard set. {report.hard.curve}</p>}
            {report.hard?.operatingPoint && <p className="mb-0 mt-2 text-[14px]">{report.hard.operatingPoint}</p>}
          </figure>
        )}
        <Link href="/incident/demo" className="text-[14px] font-semibold">Back to the live incident</Link>
      </main>
    </div>
  );
}

function Report({ report, title, results }: { report: BenchmarkFile; title: string; results: BenchmarkFile["results"] }) {
  const rows: { label: string; value: (summary: PolicySummary) => string; chart: (summary: PolicySummary) => Interval | null }[] = [
    { label: "Good units held (unit-hours)", value: (summary) => formatInterval(summary.goodUnitHoursHeld, 1), chart: (summary) => summary.goodUnitHoursHeld },
    { label: "Minutes until every pallet is decided", value: (summary) => minutesText(summary.minutesToDecide), chart: (summary) => (summary.minutesToDecide.mean == null || summary.minutesToDecide.lo == null || summary.minutesToDecide.hi == null ? null : { mean: summary.minutesToDecide.mean, lo: summary.minutesToDecide.lo, hi: summary.minutesToDecide.hi }) },
    { label: "Escaped defective units", value: (summary) => formatInterval(summary.escapedDefects, 2), chart: (summary) => summary.escapedDefects },
    { label: "Orders shipped on time", value: (summary) => formatInterval(summary.ordersOnTimePct, 1, "%"), chart: (summary) => summary.ordersOnTimePct },
    { label: "Brier", value: (summary) => (summary.brier ? formatInterval(summary.brier, 3) : "—"), chart: (summary) => summary.brier },
  ];
  return (
    <>
      <h2 className="m-0 text-[20px] font-semibold">{title}</h2>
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
                  <td key={id} className="px-3 py-3 font-mono text-[13px]">{row.value(results[id])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-[13px] text-muted">Each cell is the mean across incidents and the 95% bootstrap interval. Minutes average only the incidents where every pallet was ship-or-hold before its truck. Brier is the planner&apos;s final order exposures against whether the order truly contained a defective shaft.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {rows.map((row) => (
          <Bars key={row.label} title={row.label} rows={ORDER.map((id) => ({ id, interval: row.chart(results[id]) }))} />
        ))}
      </div>
      {report.zeroEscape && title === "Easy set" && (
        <p className="m-0 text-[14px]">
          Good unit-hours at zero escapes: hold all {report.zeroEscape.holdAll.mean.toFixed(1)}, random {report.zeroEscape.randomChecks.mean.toFixed(1)}, ours {report.zeroEscape.ours.mean.toFixed(1)}.
          {report.reductionVsHoldAll && report.reductionVsRandom && ` Ours versus hold-all ${report.reductionVsHoldAll.ours.mean.toFixed(1)}%, versus random ${report.reductionVsRandom.mean.toFixed(1)}%.`}
        </p>
      )}
      {report.hard?.zeroEscape && title === "Hard set" && (
        <p className="m-0 text-[14px]">
          Good unit-hours at zero escapes: hold all {report.hard.zeroEscape.holdAll.mean.toFixed(1)}, random {report.hard.zeroEscape.randomChecks.mean.toFixed(1)}, ours {report.hard.zeroEscape.ours.mean.toFixed(1)}.
          {report.hard.reductionVsHoldAll && report.hard.reductionVsRandom && ` Ours versus hold-all ${report.hard.reductionVsHoldAll.ours.mean.toFixed(1)}%, versus random ${report.hard.reductionVsRandom.mean.toFixed(1)}%.`}
        </p>
      )}
      {title === "Hard set" && report.hard?.reliability && <ReliabilityDiagram bins={report.hard.reliability} brier={report.hard.brierMid ?? results.ours.brier?.mean} />}
      {title === "Easy set" && <ReliabilityDiagram bins={report.reliability} brier={results.ours.brier?.mean} />}
      {title === "Easy set" && report.reliabilityMid && (
        <>
          <p className="m-0 text-[13px] text-muted">Same diagram restricted to orders with exposure strictly between 0.05 and 0.95.</p>
          <ReliabilityDiagram bins={report.reliabilityMid} brier={report.brierMid ?? undefined} />
        </>
      )}
    </>
  );
}

function Bars({ title, rows }: { title: string; rows: { id: PolicyId; interval: Interval | null }[] }) {
  const present = rows.filter((row): row is { id: PolicyId; interval: Interval } => row.interval != null);
  const max = Math.max(1e-9, ...present.map((row) => row.interval.hi));
  return (
    <section className="rounded-panel border border-line bg-white p-4">
      <h2 className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">{title.toUpperCase()}</h2>
      {present.length === 0 && <p className="mb-0 mt-3 text-[14px]">not decided before the truck</p>}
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
