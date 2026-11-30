import { bandOf, anomalyScore, type StreamBand } from "./anomaly";
import { linearForecast, type TrendForecast } from "./trend";
import type { Assumptions, Plant } from "../types";

export interface MachineStream {
  machineId: string;
  line: "L1" | "L2";
  toolId: string | null;
  readings: { t: string; y: number }[];
  anomaly: number | null;
  band: StreamBand | "none";
}

export interface PreemptiveRow {
  id: string;
  orders: string;
  detail: string;
  action: "Pre-hold" | "Ship";
}

export function machineStreams(plant: Plant, assumptions: Assumptions, upTo?: string): MachineStream[] {
  const limit = upTo ? Date.parse(upTo) : Infinity;
  return plant.machines.map((machine) => {
    const tool = [...plant.tools].reverse().find((item) => item.machineId === machine.id) ?? null;
    const readings = plant.gauges
      .filter((g) => g.machineId === machine.id && Date.parse(g.t) <= limit)
      .map((g) => ({ t: g.t, y: g.deviationMm }));
    const anomaly = anomalyScore(readings.map((r) => r.y));
    return {
      machineId: machine.id,
      line: machine.line,
      toolId: tool?.id ?? null,
      readings,
      anomaly,
      band: anomaly == null ? "none" : bandOf(anomaly, assumptions.anomalyWatch, assumptions.anomalyDrift),
    };
  });
}

export function forecastFor(stream: MachineStream, usl: number, fromIso?: string): TrendForecast | null {
  const from = fromIso ? Date.parse(fromIso) : -Infinity;
  const points = stream.readings.filter((r) => Date.parse(r.t) >= from);
  return linearForecast(points, usl);
}

/** Pallets packed from a drifting machine after the changepoint, and the orders that have none. */
export function preemptiveHolds(plant: Plant, machineId: string, driftStartIso: string): PreemptiveRow[] {
  const start = Date.parse(driftStartIso);
  const exposed = new Set<string>();
  for (const pallet of plant.pallets) {
    const hit = pallet.contents.some((content) => {
      const batch = plant.batches.find((b) => b.id === content.sourceId);
      if (!batch || Date.parse(batch.producedAt) < start) return false;
      const run = plant.runs.find((r) => r.id === batch.runId);
      return run?.machineId === machineId;
    });
    if (hit) exposed.add(pallet.id);
  }
  const rows: PreemptiveRow[] = [];
  if (exposed.size) {
    const orders = plant.orders.filter((o) => o.palletIds.some((id) => exposed.has(id))).map((o) => o.id);
    rows.push({
      id: [...exposed].join(" · "),
      orders: orders.join(", ") || "—",
      detail: `Packed from ${machineId} after the drift start`,
      action: "Pre-hold",
    });
  }
  const clearOrders = plant.orders.filter((o) => o.palletIds.every((id) => !exposed.has(id)));
  if (clearOrders.length) {
    rows.push({
      id: "Other pallets",
      orders: clearOrders.map((o) => o.id.replace("OEM-", "")).join(" · "),
      detail: `No ${machineId} parts after the drift start`,
      action: "Ship",
    });
  }
  return rows;
}
