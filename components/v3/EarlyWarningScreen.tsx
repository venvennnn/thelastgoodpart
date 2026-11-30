"use client";

import { useEffect, useMemo, useState } from "react";
import { useSettings } from "@/components/settings/store";
import { useIncident } from "@/components/incident/useIncident";
import { formatHm } from "@/lib/clock";
import { forecastFor, machineStreams, preemptiveHolds } from "@/lib/forecast/streams";
import { bocpd } from "@/lib/changepoint/bocpd";

export function EarlyWarningScreen() {
  const { data, error } = useIncident("demo");
  const assumptions = useSettings((s) => s.assumptions);
  const [cursor, setCursor] = useState<number | null>(null);

  const m3 = data?.plant.gauges.filter((g) => g.machineId === "M-3") ?? [];
  useEffect(() => {
    if (!m3.length || cursor != null) return;
    const changeAt = m3.findIndex((g) => g.t >= "2026-03-18T11:40:00.000Z");
    const start = (changeAt > 0 ? changeAt : 8) + 6;
    setCursor(Math.min(m3.length, Math.max(8, start)));
  }, [m3, cursor]);
  useEffect(() => {
    if (cursor == null || cursor >= m3.length) return;
    const timer = setInterval(() => setCursor((n) => (n == null ? n : Math.min(m3.length, n + 1))), 2000);
    return () => clearInterval(timer);
  }, [cursor, m3.length]);

  const view = useMemo(() => {
    if (!data || cursor == null) return null;
    const upTo = m3[Math.min(cursor, m3.length) - 1]?.t;
    const streams = machineStreams(data.plant, assumptions, upTo);
    const focus = streams.find((s) => s.machineId === "M-3") ?? null;
    const cp = bocpd(
      (focus?.readings ?? []).map((r) => ({ t: r.t, value: r.y })),
      assumptions.bocpdRunLength,
    );
    const forecast = focus ? forecastFor(focus, data.plant.incident.uslMm, cp.mapTime) : null;
    const holds = preemptiveHolds(data.plant, "M-3", cp.mapTime);
    return { streams, focus, cp, forecast, holds };
  }, [data, assumptions, cursor, m3]);

  if (error) return <p className="px-6 py-8 text-hold-text">{error}</p>;
  if (!data || !view) return <p className="px-6 py-8 text-muted">Loading the gauge streams…</p>;

  return (
    <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-5 sm:px-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 font-mono text-[12px] text-accentDark">PREDICTIVE CONTAINMENT · L3</p>
          <h1 className="m-0 mt-1 text-[30px] font-semibold tracking-[-0.02em]">Catch the drift before the bad part.</h1>
        </div>
        <p className="m-0 max-w-sm text-[13px] text-muted">
          Replaying the simulated M-3 bore gauge, one reading every 2 seconds. Other machines have no gauge stream in this scenario.
        </p>
      </div>

      {view.focus?.band === "drift" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-hold-stroke/30 bg-hold-fill px-4 py-3">
          <p className="m-0 text-[15px] font-semibold text-hold-text">
            Drift on L1 · M-3{view.focus.toolId ? ` · tool ${view.focus.toolId}` : ""} · score {view.focus.anomaly?.toFixed(2)}
          </p>
          <a href="/incident/demo" className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-[14px] font-semibold text-white no-underline">
            Open mission
          </a>
        </div>
      )}

      <section>
        <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">LIVE MACHINE STREAMS</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {view.streams.map((stream) => (
            <article key={stream.machineId} className="rounded-panel border border-line bg-white p-3">
              <div className="flex items-center justify-between">
                <p className="m-0 font-mono text-[13px]">{stream.line} · {stream.machineId}</p>
                <span className="text-[12px] font-semibold capitalize text-muted">{stream.band === "none" ? "No stream" : stream.band}</span>
              </div>
              <p className="m-0 mt-1 text-[13px] text-muted">{stream.toolId ? `tool ${stream.toolId} · bore gauge` : "No tool on this machine"}</p>
              <p className="m-0 mt-2 font-mono text-[22px]">{stream.anomaly == null ? "—" : stream.anomaly.toFixed(2)}</p>
            </article>
          ))}
        </div>
        <p className="m-0 mt-2 text-[12px] text-muted">
          Anomaly score 0–1. Watch ≥ {assumptions.anomalyWatch.toFixed(2)} · Drift ≥ {assumptions.anomalyDrift.toFixed(2)}. Both are demo thresholds on Settings.
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">L1 · M-3 · FORECAST</p>
          <p className="m-0 mt-1 text-[14px]">Changepoint at {formatHm(view.cp.mapTime)}. Bayesian linear trend on the readings after it.</p>
          <ForecastChart readings={view.focus?.readings ?? []} usl={data.plant.incident.uslMm} forecast={view.forecast} />
          <p className="m-0 mt-2 font-mono text-[13px]">
            {view.forecast?.hoursToUsl == null
              ? "The fitted slope is not climbing toward the USL."
              : view.forecast.hoursToUsl === 0
                ? "The latest reading is already at the USL."
                : view.forecast.hoursToUsl > 4
                  ? "The fitted slope does not reach the USL within this shift."
                  : `Mean crosses USL in about ${(view.forecast.hoursToUsl * 60).toFixed(0)} min.`}
          </p>
        </section>
        <section className="rounded-panel border border-line bg-white p-4">
          <p className="m-0 text-[13px] font-semibold tracking-[0.04em] text-muted">PRE-EMPTIVE HOLDS</p>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {view.holds.map((row) => (
              <li key={row.id} className="rounded-xl border border-line px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[13px]">{row.id}</span>
                  <span className={`text-[12px] font-semibold ${row.action === "Pre-hold" ? "text-hold-text" : "text-clear-text"}`}>{row.action}</span>
                </div>
                <p className="m-0 text-[13px]">{row.orders}</p>
                <p className="m-0 text-[12px] text-muted">{row.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="grid gap-3 rounded-panel border border-line bg-panel p-4 sm:grid-cols-3">
        <div>
          <p className="m-0 text-[13px] text-muted">Median warning lead time</p>
          <p className="m-0 font-mono text-[18px]">[from validation run]</p>
        </div>
        <div>
          <p className="m-0 text-[13px] text-muted">False alarms per shift</p>
          <p className="m-0 font-mono text-[18px]">[from validation run]</p>
        </div>
        <div>
          <p className="m-0 text-[13px] text-muted">Validated on</p>
          <p className="m-0 text-[14px]">Not yet run — Bosch line and SECOM, see /ml/validation</p>
        </div>
      </section>
    </main>
  );
}

function ForecastChart({
  readings,
  usl,
  forecast,
}: {
  readings: { t: string; y: number }[];
  usl: number;
  forecast: ReturnType<typeof forecastFor>;
}) {
  if (readings.length < 2) return <p className="mt-4 text-muted">Waiting for enough readings.</p>;
  const width = 560;
  const height = 180;
  const ys = readings.map((r) => r.y);
  const future = forecast?.horizon.map((h) => h.high) ?? [];
  const max = Math.max(usl, ...ys, 0.001) * 1.35;
  const xOf = (i: number, n: number) => 28 + (i / Math.max(1, n - 1)) * (width - 40);
  const yOf = (v: number) => 12 + (1 - Math.min(Math.max(v, 0), max) / max) * (height - 28);
  const line = readings.map((r, i) => `${xOf(i, readings.length)},${yOf(r.y)}`).join(" ");
  const mean = forecast?.horizon.map((h, i) => `${xOf(readings.length - 1 + i, readings.length + (forecast?.horizon.length ?? 1) - 1)},${yOf(h.mean)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 w-full" role="img" aria-label="Bore forecast with a 90 percent band">
      <line x1={28} x2={width - 8} y1={yOf(usl)} y2={yOf(usl)} stroke="#D92D20" strokeDasharray="4 4" />
      <text x={32} y={yOf(usl) - 4} fontSize="11" fill="#D92D20">USL</text>
      <polyline fill="none" stroke="#16181D" strokeWidth="2" points={line} />
      {mean && <polyline fill="none" stroke="#E8590C" strokeWidth="2" points={mean} />}
    </svg>
  );
}
