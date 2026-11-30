"use client";

import { useState } from "react";
import Link from "next/link";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { runBenchmark, type BenchmarkReport } from "@/lib/bench/policies";
import { ReliabilityDiagram } from "@/components/charts/ReliabilityDiagram";
import { useSettings } from "@/components/settings/store";
import { Mark, SimBadge } from "@/components/ui/Mark";

export default function BenchmarkPage() {
  const assumptions = useSettings((s) => s.assumptions);
  const [n, setN] = useState(12);
  const [gap, setGap] = useState(0.7);
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState("Runs in a web worker. Falls back to this tab if the worker cannot start.");

  function run() {
    setRunning(true);
    setNote("Running…");
    const payload = { n, gapRate: gap, assumptions };
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL("../../lib/bench/worker.ts", import.meta.url));
      worker.onmessage = (event: MessageEvent<BenchmarkReport>) => {
        finish(event.data);
        worker?.terminate();
      };
      worker.onerror = () => {
        worker?.terminate();
        finish(runBenchmark(n, assumptions, gap));
        setNote("Worker failed to start. Ran on the main thread instead.");
      };
      worker.postMessage(payload);
    } catch {
      finish(runBenchmark(n, assumptions, gap));
      setNote("Worker unavailable. Ran on the main thread instead.");
    }
  }

  function finish(next: BenchmarkReport) {
    setReport(next);
    setRunning(false);
    window.localStorage.setItem("tlgp-benchmark", JSON.stringify({ bins: next.bins, brier: next.brier, policies: next.policies, generatedAt: next.generatedAt }));
    setNote(`Finished ${next.n} incidents at ${next.generatedAt}.`);
  }

  function download() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "benchmark.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <Top />
      <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-6 sm:px-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="m-0 text-[32px] font-semibold tracking-[-0.02em]">Benchmark</h1>
            <p className="mt-1 max-w-2xl text-[15px] text-[#4A505B]">Simulated incidents across fault types and gap rates. Policies: hold everything sharing a lot or shift, random actions with the same budget, and this model. Ground truth is used only to score them.</p>
          </div>
          <SimBadge />
        </div>
        <div className="flex flex-wrap items-end gap-3 rounded-panel border border-line bg-panel p-4">
          <label className="text-[13px]">Incidents
            <input type="number" min={1} max={40} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-1 block min-h-11 w-24 rounded-lg border border-line px-2 font-mono" />
          </label>
          <label className="text-[13px]">Gap rate
            <input type="number" min={0} max={1} step={0.1} value={gap} onChange={(e) => setGap(Number(e.target.value))} className="mt-1 block min-h-11 w-24 rounded-lg border border-line px-2 font-mono" />
          </label>
          <button type="button" onClick={run} disabled={running} className="min-h-11 rounded-full bg-accent px-5 font-semibold text-white">{running ? "Running…" : "Run benchmark"}</button>
          <button type="button" onClick={download} disabled={!report} className="min-h-11 rounded-full border border-line bg-white px-5">Download JSON</button>
          <span className="text-[13px] text-muted">{note} Costs are the demo assumptions {assumptions.weibullSource === "assumed" ? "(Weibull assumed)" : ""}.</span>
        </div>
        {!report && <p className="text-[14px] text-muted">No run yet. Nothing on this page is a placeholder number.</p>}
        {report && (
          <>
            <div className="overflow-x-auto rounded-panel border border-line">
              <table className="w-full text-left text-[14px]">
                <thead className="bg-panel font-mono text-[11px] uppercase text-faint">
                  <tr>
                    <th className="px-3 py-2">Policy</th>
                    <th>Good unit-hours held</th>
                    <th>Actions</th>
                    <th>Escaped defectives</th>
                    <th>Orders on time</th>
                  </tr>
                </thead>
                <tbody>
                  {(["holdAll", "random", "ours"] as const).map((key) => {
                    const row = report.policies[key];
                    return (
                      <tr key={key} className="border-t border-line">
                        <td className="px-3 py-2 font-semibold">{row.name}</td>
                        <td className="font-mono">{row.goodUnitHours.toFixed(0)}</td>
                        <td className="font-mono">{row.actions.toFixed(2)}</td>
                        <td className="font-mono">{row.escapedDefectives.toFixed(2)}</td>
                        <td className="font-mono">{row.ordersOnTime.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ReliabilityDiagram bins={report.bins} brier={report.brier} />
            <p className="text-[13px] text-muted">Averages over {report.n} incidents. The reliability diagram bins order exposure against whether the order actually contained a defective shaft. Saving the JSON also feeds the model panel on the floor via this browser.</p>
          </>
        )}
        <Link href="/incident/demo" className="text-[14px] font-semibold">Back to the live incident</Link>
      </main>
    </div>
  );
}

function Top() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex min-h-[58px] max-w-floor items-center gap-3 px-5 sm:px-7">
        <Link href="/" className="flex items-center gap-2 text-ink no-underline"><Mark /><span className="font-semibold">The Last Good Part</span></Link>
        <span className="text-muted">Benchmark</span>
      </div>
    </header>
  );
}
