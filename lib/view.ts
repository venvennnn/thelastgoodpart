import type { Assumptions } from "./types";
import type { EvidenceItem, Plant } from "./types";
import { bocpd, type ChangepointResult } from "./changepoint/bocpd";
import { formatHm, intervalLabel } from "./clock";
import { explanationTrace, infer, type OrderExposure, type Posterior, type TraceStep } from "./infer/posterior";
import { conservativeHoldQty } from "./bench/policies";
import { rankActions, type RankedAction } from "./voi/rank";

export interface ChangepointView {
  result: ChangepointResult;
  headline: string;
  notes: string[];
  toolChange?: { t: string; label: string };
  usl: number;
}

export interface FloorModel {
  posterior: Posterior;
  changepoint: ChangepointView;
  actions: RankedAction[];
  traceOrderId: string;
  trace: TraceStep[];
  heldOrders: number;
  clearOrders: number;
  heldShafts: number;
  holdAllShafts: number;
}

function changepointView(plant: Plant, result: ChangepointResult): ChangepointView {
  const tool = plant.tools.find((t) => t.id === "T-14");
  const start = Date.parse(result.interval[0]);
  const end = Date.parse(result.interval[1]);
  const dropped = plant.batches.filter((batch) => {
    const run = plant.runs.find((r) => r.id === batch.runId);
    return run?.machineId === "M-3" && Date.parse(batch.producedAt) < start;
  });
  const notes = [
    dropped.length
      ? `Suspect window narrowed from the whole shift. ${dropped.map((b) => b.id).join(" and ")} fall before ${formatHm(result.interval[0])} and drop out of scope.`
      : `The 90% interval sits on ${intervalLabel(result.interval)}.`,
  ];
  if (tool && Math.abs(Date.parse(tool.changedAt) - start) <= 20 * 60 * 1000) {
    notes.push(`Matches the tool change. The changepoint lines up with ${tool.id}’s ${formatHm(tool.changedAt)} change, which raises the tool-wear hypothesis.`);
  } else if (tool) {
    notes.push(`Tool ${tool.id} was changed at ${formatHm(tool.changedAt)}. Compare that mark with the posterior under the axis.`);
  }
  const headline =
    formatHm(result.interval[0]) === formatHm(result.interval[1])
      ? `Drift most likely began at ${formatHm(result.interval[0])} (90% of the posterior is on this reading).`
      : `Drift most likely began ${intervalLabel(result.interval)} (90% interval).`;
  return {
    result,
    headline,
    notes,
    toolChange: tool ? { t: tool.changedAt, label: `${tool.id} change ${formatHm(tool.changedAt)}` } : undefined,
    usl: plant.incident.uslMm,
  };
}

export function buildFloorModel(
  plant: Plant,
  evidence: EvidenceItem[],
  assumptions: Assumptions,
  minutesLeft: (orderId: string) => number,
  nowIso?: string,
): FloorModel {
  const changepoint = bocpd(
    plant.gauges.filter((g) => g.machineId === "M-3").map((g) => ({ t: g.t, value: g.deviationMm })),
    assumptions.bocpdRunLength,
  );
  const posterior = infer(plant, evidence, assumptions, changepoint);
  const actions = rankActions({ plant, evidence, assumptions, changepoint, minutesLeft, nowIso }, posterior);
  const traceOrder = posterior.orders.find((o) => o.orderId === "OEM-A") ?? posterior.orders[0];
  const held = posterior.orders.filter((o) => o.status !== "clear");
  return {
    posterior,
    changepoint: changepointView(plant, changepoint),
    actions,
    traceOrderId: traceOrder?.orderId ?? "OEM-A",
    trace: traceOrder ? explanationTrace(plant, evidence, assumptions, changepoint, traceOrder.orderId) : [],
    heldOrders: held.length,
    clearOrders: posterior.orders.length - held.length,
    heldShafts: held.reduce((s, o) => s + o.qty, 0),
    holdAllShafts: conservativeHoldQty(plant),
  };
}

export function orderById(posterior: Posterior, id: string): OrderExposure | undefined {
  return posterior.orders.find((o) => o.orderId === id);
}

export type { Posterior, RankedAction, TraceStep };
