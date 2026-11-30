import { STATUS_COLOR } from "../assumptions";
import type { Posterior } from "../infer/posterior";
import { indexPlant } from "../sim/plant";
import type { ExposureStatus, Plant } from "../types";

export type EdgeTone = "exposed" | "partial" | "missing" | "none";

export interface LineageNode {
  id: string;
  kind: "lot" | "run" | "batch" | "rework" | "pallet" | "order";
  column: number;
  label: string;
  sublabel: string;
  status: ExposureStatus | "neutral";
}

export interface LineageEdge {
  from: string;
  to: string;
  tone: EdgeTone;
  dashed: boolean;
  label?: string;
}

export interface LineageGraph {
  columns: { title: string; nodes: LineageNode[] }[];
  edges: LineageEdge[];
}

function orderStatus(posterior: Posterior | null, orderId: string): ExposureStatus | "neutral" {
  return posterior?.orders.find((o) => o.orderId === orderId)?.status ?? "neutral";
}

/**
 * Column DAG: lot → machine·tool·shift → batch/rework → pallet → order.
 * Edge colour follows the designs: red documented exposure, amber shared lot,
 * dashed amber for a missing record, grey when there is no shared lineage
 * with the failed batch.
 */
export function buildLineage(plant: Plant, posterior: Posterior | null): LineageGraph {
  const index = indexPlant(plant);
  const failed = index.batchById.get(plant.incident.failedBatchId);
  const failedRun = failed ? index.runById.get(failed.runId) : undefined;

  const exposedBatch = new Set<string>();
  const lotBatch = new Set<string>();
  if (failed && failedRun) {
    for (const batch of plant.batches) {
      const run = index.runById.get(batch.runId);
      if (!run) continue;
      if (run.toolId === failedRun.toolId && run.machineId === failedRun.machineId && Date.parse(batch.producedAt) >= Date.parse(failedRun.start)) {
        exposedBatch.add(batch.id);
      }
      if (run.lotId === failedRun.lotId) lotBatch.add(batch.id);
    }
  }

  const lots = plant.lots.map<LineageNode>((lot) => ({
    id: lot.id,
    kind: "lot",
    column: 0,
    label: lot.id,
    sublabel: lot.supplier,
    status: failedRun?.lotId === lot.id ? "undecided" : "neutral",
  }));

  const runs = plant.runs.map<LineageNode>((run) => ({
    id: run.id,
    kind: "run",
    column: 1,
    label: `${run.machineId} · ${run.toolId}`,
    sublabel: `Shift ${run.shift}`,
    status: run.id === failedRun?.id ? "hold" : "neutral",
  }));

  const batches = plant.batches.map<LineageNode>((batch) => ({
    id: batch.id,
    kind: "batch",
    column: 2,
    label: batch.id,
    sublabel: `${batch.qty} shafts`,
    status: batch.id === plant.incident.failedBatchId ? "hold" : exposedBatch.has(batch.id) ? "hold" : "neutral",
  }));

  const reworks = plant.reworks.map<LineageNode>((rework) => ({
    id: rework.id,
    kind: "rework",
    column: 2,
    label: rework.id,
    sublabel: rework.parentBatchId ? `parent ${rework.parentBatchId}` : "source?",
    status: rework.parentBatchId ? "neutral" : "undecided",
  }));

  const palletStatus = (palletId: string): ExposureStatus | "neutral" => {
    const order = plant.orders.find((o) => o.palletIds.includes(palletId));
    return order ? orderStatus(posterior, order.id) : "neutral";
  };

  const pallets = plant.pallets.map<LineageNode>((pallet) => ({
    id: pallet.id,
    kind: "pallet",
    column: 3,
    label: pallet.id,
    sublabel: pallet.packingListMissing ? "packing list missing" : `${pallet.contents.reduce((s, c) => s + c.qty, 0)} shafts`,
    status: palletStatus(pallet.id),
  }));

  const orders = plant.orders.map<LineageNode>((order) => {
    const exposure = posterior?.orders.find((o) => o.orderId === order.id);
    return {
      id: order.id,
      kind: "order" as const,
      column: 4,
      label: order.customer,
      sublabel: exposure ? exposure.p.toFixed(2) : "—",
      status: exposure?.status ?? "neutral",
    };
  });

  const edges: LineageEdge[] = [];
  for (const run of plant.runs) {
    const tone: EdgeTone = run.lotId === failedRun?.lotId ? (run.id === failedRun?.id ? "exposed" : "partial") : "none";
    edges.push({ from: run.lotId, to: run.id, tone, dashed: false });
  }
  for (const batch of plant.batches) {
    const tone: EdgeTone = exposedBatch.has(batch.id) ? "exposed" : lotBatch.has(batch.id) ? "partial" : "none";
    edges.push({ from: batch.runId, to: batch.id, tone, dashed: false });
  }
  for (const rework of plant.reworks) {
    if (rework.parentBatchId) {
      edges.push({ from: rework.parentBatchId, to: rework.id, tone: exposedBatch.has(rework.parentBatchId) ? "exposed" : "none", dashed: false });
    } else {
      for (const candidate of rework.parentCandidates ?? []) {
        edges.push({
          from: candidate.batchId,
          to: rework.id,
          tone: "missing",
          dashed: true,
          label: `${Math.round(candidate.weight * 100)}%`,
        });
      }
    }
  }
  for (const pallet of plant.pallets) {
    if (pallet.packingListMissing) {
      for (const candidate of pallet.contentCandidates ?? []) {
        edges.push({ from: candidate.sourceId, to: pallet.id, tone: "missing", dashed: true, label: `${Math.round(candidate.weight * 100)}%` });
      }
    } else {
      for (const content of pallet.contents) {
        const rework = index.reworkById.get(content.sourceId);
        const from = content.sourceId;
        const tone: EdgeTone = rework && !rework.parentBatchId ? "missing" : exposedBatch.has(content.sourceId) ? "exposed" : lotBatch.has(content.sourceId) ? "partial" : "none";
        edges.push({ from, to: pallet.id, tone, dashed: !!rework && !rework.parentBatchId });
      }
    }
  }
  for (const order of plant.orders) {
    const status = orderStatus(posterior, order.id);
    const tone: EdgeTone = status === "hold" ? "exposed" : status === "undecided" ? "partial" : status === "clear" ? "none" : "none";
    for (const palletId of order.palletIds) edges.push({ from: palletId, to: order.id, tone, dashed: false });
  }

  const columns = [
    { title: "Lot", nodes: lots },
    { title: "Machine · tool · shift", nodes: runs },
    { title: "Batch / rework", nodes: [...batches, ...reworks] },
    { title: "Pallet", nodes: pallets },
    { title: "Order", nodes: orders },
  ];
  return { columns, edges };
}

export function edgeColor(tone: EdgeTone): string {
  if (tone === "exposed") return STATUS_COLOR.hold.stroke;
  if (tone === "partial" || tone === "missing") return STATUS_COLOR.undecided.stroke;
  return "#C3C8CF";
}
