import type { Plant } from "@/lib/types";
import type { FloorMap, FloorOrderInput, FloorPath, PathStyle, Station } from "./types";

/** View scale. Station slots come from the plant; this only sets how far apart a slot is. */
const CELL = 2.5;

function readPos(record: object): [number, number] | null {
  if (!("pos" in record)) return null;
  const pos = (record as { pos?: unknown }).pos;
  if (!Array.isArray(pos) || pos.length < 2) return null;
  if (typeof pos[0] !== "number" || typeof pos[1] !== "number") return null;
  if (!Number.isFinite(pos[0]) || !Number.isFinite(pos[1])) return null;
  return [pos[0], pos[1]];
}

function slot(record: object, col: number, row: number): [number, number] {
  return readPos(record) ?? [col * CELL, row * CELL];
}

interface Resolved {
  lotId?: string;
  machineId?: string;
  reworkId?: string;
  missing: boolean;
}

function resolveSource(plant: Plant, sourceId: string): Resolved {
  const batch = plant.batches.find((item) => item.id === sourceId);
  if (batch) {
    const run = plant.runs.find((item) => item.id === batch.runId);
    return { lotId: run?.lotId, machineId: run?.machineId, missing: false };
  }
  const rework = plant.reworks.find((item) => item.id === sourceId);
  if (!rework) return { missing: true };
  const parent = rework.parentBatchId ? plant.batches.find((item) => item.id === rework.parentBatchId) : undefined;
  const run = parent ? plant.runs.find((item) => item.id === parent.runId) : undefined;
  return {
    lotId: run?.lotId,
    machineId: run?.machineId,
    reworkId: rework.id,
    missing: rework.parentBatchId == null,
  };
}

function palletSource(plant: Plant, pallet: Plant["pallets"][number]): { sourceId?: string; missing: boolean } {
  if (pallet.packingListMissing) {
    const best = [...(pallet.contentCandidates ?? [])].sort((a, b) => b.weight - a.weight)[0];
    return { sourceId: best?.sourceId ?? pallet.contents[0]?.sourceId, missing: true };
  }
  const dominant = [...pallet.contents].sort((a, b) => b.qty - a.qty)[0];
  const anyMissing = pallet.contents.some((content) => resolveSource(plant, content.sourceId).missing);
  return { sourceId: dominant?.sourceId, missing: anyMissing };
}

function styleFor(missing: boolean, status: FloorOrderInput["status"] | undefined): PathStyle | null {
  if (missing) return "missing";
  if (status === "hold") return "documented";
  if (status === "undecided") return "partial";
  return null;
}

/**
 * Floor layout from the plant. A record's own `pos` wins when the simulator
 * has one. Otherwise the slot is the record's index on its line, lot row,
 * or dispatch row — never a hand-placed coordinate per id.
 */
export function buildFloorMap(plant: Plant, orders: FloorOrderInput[]): FloorMap {
  const orderById = new Map(orders.map((order) => [order.id, order]));
  const failedBatch = plant.batches.find((batch) => batch.id === plant.incident.failedBatchId);
  const failedRun = failedBatch ? plant.runs.find((run) => run.id === failedBatch.runId) : undefined;
  const line1 = plant.machines.filter((machine) => machine.line === "L1");
  const line2 = plant.machines.filter((machine) => machine.line === "L2");

  const stations: Station[] = [];

  plant.lots.forEach((lot, index) => {
    const [x, z] = slot(lot, -0.15, index * 1.45);
    const alert = lot.id === failedRun?.lotId;
    stations.push({
      id: lot.id,
      kind: "lot",
      x,
      z,
      label: lot.id,
      tone: alert ? "alert" : "neutral",
      glow: false,
      size: [1.4, 0.9, 1.05],
    });
  });

  line1.forEach((machine, index) => {
    const step = 1.28;
    const [x, z] = slot(machine, 1.1 + index * step, 0);
    const hot = machine.id === failedRun?.machineId;
    stations.push({
      id: machine.id,
      kind: "machine",
      x,
      z,
      label: hot && failedRun ? `${machine.id} · ${failedRun.toolId}` : machine.id,
      tone: hot ? "alert" : "neutral",
      glow: false,
      size: [1.35, 1.15, 1.05],
    });
  });

  line2.forEach((machine, index) => {
    const [x, z] = slot(machine, 0.35 + index * 1.28, 1.4);
    stations.push({
      id: machine.id,
      kind: "machine",
      x,
      z,
      label: machine.id,
      tone: "neutral",
      glow: false,
      size: [1.3, 1.0, 1.0],
    });
  });

  const failedOnLine = line1.findIndex((machine) => machine.id === failedRun?.machineId);
  const cmmIndex = failedOnLine >= 0 ? failedOnLine : line1.length;
  stations.push({
    id: "CMM",
    kind: "cmm",
    x: (1.1 + cmmIndex * 1.28 + 1.15) * CELL,
    z: -0.45 * CELL,
    label: "CMM",
    tone: "alert",
    glow: false,
    size: [0.7, 1.55, 0.7],
  });

  plant.reworks.forEach((rework, index) => {
    const [x, z] = slot(rework, -0.35 + index, 2.85);
    const open = rework.parentBatchId == null;
    stations.push({
      id: rework.id,
      kind: "rework",
      x,
      z,
      label: open ? `${rework.id} · source?` : rework.id,
      tone: open ? "undecided" : "neutral",
      glow: false,
      size: [1.2, 0.55, 0.9],
    });
  });

  const pallets = [...plant.pallets].sort((a, b) => a.packedAt.localeCompare(b.packedAt) || a.id.localeCompare(b.id));
  const groups: { orderId: string; members: typeof pallets }[] = [];
  for (const pallet of pallets) {
    const order = plant.orders.find((item) => item.palletIds.includes(pallet.id));
    const orderId = order?.id ?? pallet.id;
    const group = groups.find((item) => item.orderId === orderId) ?? { orderId, members: [] };
    if (group.members.length === 0) groups.push(group);
    group.members.push(pallet);
  }
  groups.forEach((group, col) => {
    group.members.forEach((pallet, row) => {
      const order = plant.orders.find((item) => item.id === group.orderId);
      const view = order ? orderById.get(order.id) : undefined;
      const [x, z] = slot(pallet, 1.65 + col * 1.22, 2.65 + row * 0.46);
      const tone = view?.status ?? "neutral";
      stations.push({
        id: pallet.id,
        kind: "pallet",
        x,
        z,
        label: row === 0 ? (view ? `${view.id} ${view.p.toFixed(2)}` : pallet.id) : "",
        tone,
        glow: tone === "hold" || tone === "undecided",
        size: [0.95, 0.42, 0.75],
      });
    });
  });

  const earliest = [...plant.orders].sort((a, b) => a.dispatchAt.localeCompare(b.dispatchAt))[0];
  const truckId = "TRUCK";
  stations.push({
    id: truckId,
    kind: "truck",
    x: (1.65 + groups.length * 1.22 + 0.35) * CELL,
    z: 2.15 * CELL,
    label: earliest ? earliest.customer : "Truck",
    tone: "neutral",
    glow: false,
    size: [1.7, 0.95, 1.05],
  });

  let rawMinX = Infinity;
  let rawMaxX = -Infinity;
  let rawMinZ = Infinity;
  let rawMaxZ = -Infinity;
  for (const station of stations) {
    rawMinX = Math.min(rawMinX, station.x);
    rawMaxX = Math.max(rawMaxX, station.x);
    rawMinZ = Math.min(rawMinZ, station.z);
    rawMaxZ = Math.max(rawMaxZ, station.z);
  }
  const cx = (rawMinX + rawMaxX) / 2;
  const cz = (rawMinZ + rawMaxZ) / 2;
  for (const station of stations) {
    station.x -= cx;
    station.z -= cz;
  }

  const byId = new Map(stations.map((station) => [station.id, station]));
  const paths: FloorPath[] = [];
  for (const pallet of pallets) {
    const order = plant.orders.find((item) => item.palletIds.includes(pallet.id));
    const view = order ? orderById.get(order.id) : undefined;
    const source = palletSource(plant, pallet);
    const resolved = source.sourceId ? resolveSource(plant, source.sourceId) : { missing: true };
    const style = styleFor(source.missing || resolved.missing, view?.status);
    if (!style) continue;
    const points: [number, number][] = [];
    const push = (id?: string) => {
      const station = id ? byId.get(id) : undefined;
      if (!station) return;
      const last = points[points.length - 1];
      if (last && last[0] === station.x && last[1] === station.z) return;
      points.push([station.x, station.z]);
    };
    push(resolved.lotId);
    push(resolved.machineId);
    push(resolved.reworkId);
    push(pallet.id);
    if (points.length >= 2) paths.push({ id: pallet.id, points, style });
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const station of stations) {
    minX = Math.min(minX, station.x);
    maxX = Math.max(maxX, station.x);
    minZ = Math.min(minZ, station.z);
    maxZ = Math.max(maxZ, station.z);
  }
  const pad = CELL;
  return {
    stations,
    paths,
    truckId,
    bounds: { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad },
  };
}
