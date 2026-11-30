"use client";

import { formatHm } from "@/lib/clock";
import type { ChangepointView } from "@/lib/view";
import type { GaugeReading } from "@/lib/types";

export function ChangepointChart({ view, readings }: { view: ChangepointView; readings: GaugeReading[] }) {
  const width = 720;
  const height = 230;
  const left = 46;
  const right = 704;
  const top = 18;
  const axis = 172;
  if (readings.length === 0) return null;
  const times = readings.map((r) => Date.parse(r.t));
  const t0 = times[0];
  const t1 = times[times.length - 1];
  const xOf = (t: number) => left + ((t - t0) / Math.max(1, t1 - t0)) * (right - left);
  const yOf = (value: number) => {
    const usl = view.usl;
    const scale = (axis - top - 8) / (usl * 1.35);
    return axis - 8 - value * scale;
  };
  const maxP = Math.max(...view.result.posterior, 0.001);
  const posteriorPath = view.result.posterior
    .map((p, i) => {
      const x = xOf(Date.parse(view.result.times[i]));
      const y = 204 - (p / maxP) * 22;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const toolX = view.toolChange ? xOf(Date.parse(view.toolChange.t)) : null;
  const startX = xOf(Date.parse(view.result.interval[0]));
  const endX = xOf(Date.parse(view.result.interval[1]));
  const hours = uniqueHours(times);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={view.headline}>
      <rect x={Math.min(startX, endX)} y={top} width={Math.max(8, Math.abs(endX - startX))} height={axis - top} fill="#FDE3E0" opacity="0.55" />
      <line x1={left} y1={yOf(0)} x2={right} y2={yOf(0)} stroke="#9AA0A8" strokeDasharray="3 4" />
      <text x={40} y={yOf(0) + 4} fontSize="10.5" fill="#9AA0A8" textAnchor="end" fontFamily="IBM Plex Mono, monospace">+0</text>
      <line x1={left} y1={yOf(view.usl)} x2={right} y2={yOf(view.usl)} stroke="#D92D20" />
      <text x={40} y={yOf(view.usl) + 4} fontSize="10.5" fill="#D92D20" textAnchor="end" fontFamily="IBM Plex Mono, monospace">+{view.usl.toFixed(3)}</text>
      {hours.map((hour) => {
        const x = xOf(hour);
        return (
          <g key={hour}>
            <line x1={x} y1={top} x2={x} y2={axis} stroke="#EEF0EC" />
            <text x={x} y={224} fontSize="10.5" fill="#5B616B" textAnchor="middle" fontFamily="IBM Plex Mono, monospace">{formatHm(new Date(hour).toISOString())}</text>
          </g>
        );
      })}
      {toolX != null && (
        <g>
          <line x1={toolX} y1={14} x2={toolX} y2={axis} stroke="#16181D" strokeDasharray="4 3" />
          <text x={toolX + 6} y={26} fontSize="10.5" fill="#16181D" fontFamily="IBM Plex Mono, monospace">{view.toolChange?.label}</text>
        </g>
      )}
      {readings.map((reading) => {
        const after = view.toolChange ? Date.parse(reading.t) >= Date.parse(view.toolChange.t) : false;
        const last = reading === readings[readings.length - 1];
        return (
          <circle
            key={reading.t}
            cx={xOf(Date.parse(reading.t))}
            cy={yOf(reading.deviationMm)}
            r={last ? 4.5 : 2.8}
            fill={after ? "#D92D20" : "#7A818B"}
            stroke={last ? "#fff" : "none"}
          />
        );
      })}
      <text x={right - 8} y={yOf(readings[readings.length - 1].deviationMm) - 10} fontSize="10.5" fill="#B42318" textAnchor="end" fontFamily="IBM Plex Mono, monospace">
        failed part {formatHm(readings[readings.length - 1].t)}
      </text>
      <path d={`${posteriorPath} L${xOf(t1)} 204 L${xOf(t0)} 204 Z`} fill="#E8590C" opacity="0.85" />
      <text x={left} y={200} fontSize="10.5" fill="#5B616B" fontFamily="IBM Plex Mono, monospace">P(start)</text>
    </svg>
  );
}

function uniqueHours(times: number[]): number[] {
  const seen = new Set<string>();
  const out: number[] = [];
  for (const t of times) {
    const d = new Date(t);
    const key = d.toISOString().slice(0, 13);
    if (seen.has(key)) continue;
    if (d.getUTCMinutes() > 10) continue;
    seen.add(key);
    out.push(Date.parse(d.toISOString().slice(0, 13) + ":00:00.000Z"));
  }
  return out;
}
