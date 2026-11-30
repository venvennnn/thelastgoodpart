import { gaussian, mulberry32 } from "../math";
import type {
  Batch,
  EvidenceItem,
  FaultType,
  GaugeReading,
  GroundTruth,
  InspectionResult,
  LatentSpec,
  Link,
  MaterialLot,
  Order,
  Pallet,
  Plant,
  PlantBundle,
  RetainedSample,
  Rework,
  Run,
  SourceRecord,
  Tool,
} from "../types";

export const DEMO_SEED = 2036;
const DAY = "2026-03-18";

export interface GapRates {
  reworkParent: number;
  packingList: number;
  toolNoteOnly: number;
}

export interface FaultSpec {
  type: FaultType;
  target: string;
  startTime: string;
}

export interface PlantConfig {
  theta?: number;
  epsilon?: number;
  gapRates?: Partial<GapRates>;
  fault?: FaultSpec;
  /** When false, skip Bernoulli draws (inference tests do not need them). */
  simulateDefects?: boolean;
  /**
   * `hard` builds a larger dispatch with a short clock. The demo path
   * leaves this unset and keeps the fixed nine-pallet skeleton.
   */
  scenario?: "standard" | "hard";
}

const DEFAULT_GAPS: GapRates = { reworkParent: 1, packingList: 1, toolNoteOnly: 1 };

function iso(hhmm: string): string {
  return `${DAY}T${hhmm}:00.000Z`;
}

function shiftOf(isoTime: string): "A" | "B" | "C" {
  const h = new Date(isoTime).getUTCHours();
  if (h >= 6 && h < 12) return "A";
  if (h >= 12 && h < 20) return "B";
  return "C";
}

interface Built {
  lots: MaterialLot[];
  machines: Plant["machines"];
  tools: Tool[];
  runs: Run[];
  batches: Batch[];
  reworks: Rework[];
  pallets: Pallet[];
  orders: Order[];
  samples: RetainedSample[];
  failedBatchId: string;
  detectedAt: string;
  reworkId: string;
  missingPalletId: string;
  cleanParentId: string;
  exposedParentId: string;
  packingCleanId: string;
  packingExposedId: string;
}

/**
 * One factory shape for every seed. The demo seed forces the story in the
 * designs: OS-22 from B-112, tool T-14 changed at 11:40, lot SL-2291 shared
 * with Line 2, rework R-17 with an unlogged parent, pallet P9 with no packing
 * list, orders OEM-A … OEM-E.
 */
function buildSkeleton(gaps: { reworkMissing: boolean; packingMissing: boolean }): Built {
  const lots: MaterialLot[] = [
    { id: "SL-2291", receivedAt: iso("05:40"), supplier: "Mill-North" },
    { id: "SL-2288", receivedAt: iso("05:20"), supplier: "Mill-South" },
  ];
  const machines: Plant["machines"] = [
    { id: "M-1", line: "L1", lastPmAt: "2026-03-11T06:00:00.000Z" },
    { id: "M-2", line: "L1", lastPmAt: "2026-03-11T06:00:00.000Z" },
    { id: "M-3", line: "L1", lastPmAt: "2026-03-12T06:00:00.000Z" },
    { id: "M-4", line: "L2", lastPmAt: "2026-03-10T06:00:00.000Z" },
    { id: "M-5", line: "L2", lastPmAt: "2026-03-10T06:00:00.000Z" },
    { id: "M-6", line: "L2", lastPmAt: "2026-03-09T06:00:00.000Z" },
  ];
  const tools: Tool[] = [
    { id: "T-11", machineId: "M-1", changedAt: iso("06:00") },
    { id: "T-12", machineId: "M-2", changedAt: iso("06:10") },
    { id: "T-13", machineId: "M-3", changedAt: iso("06:15"), removedAt: iso("11:40") },
    { id: "T-14", machineId: "M-3", changedAt: iso("11:40") },
    { id: "T-20", machineId: "M-4", changedAt: iso("06:30") },
    { id: "T-21", machineId: "M-5", changedAt: iso("06:40") },
    { id: "T-22", machineId: "M-6", changedAt: iso("07:00") },
  ];

  const run = (
    id: string,
    machineId: string,
    toolId: string,
    lotId: string,
    start: string,
    end: string,
  ): Run => ({ id, machineId, toolId, lotId, shift: shiftOf(start), start: iso(start), end: iso(end) });

  const runs: Run[] = [
    run("RN-100", "M-1", "T-11", "SL-2288", "07:00", "09:00"),
    run("RN-PRE", "M-3", "T-13", "SL-2291", "08:20", "11:20"),
    run("RN-L2", "M-4", "T-20", "SL-2291", "07:30", "12:10"),
    run("RN-D", "M-2", "T-12", "SL-2288", "07:40", "10:40"),
    run("RN-E", "M-5", "T-21", "SL-2288", "08:00", "11:30"),
    run("RN-C", "M-6", "T-22", "SL-2288", "08:10", "10:20"),
    run("RN-T14", "M-3", "T-14", "SL-2291", "11:40", "14:00"),
    run("RN-T14B", "M-3", "T-14", "SL-2291", "14:15", "15:20"),
  ];
  // The T-14 run starts at the 11:40 change and its shafts are the afternoon
  // shift's output. Shift is stamped from that, not from the first minute.
  const afternoon = runs.find((r) => r.id === "RN-T14");
  if (afternoon) afternoon.shift = "B";

  const batch = (id: string, runId: string, qty: number, produced: string): Batch => ({
    id,
    runId,
    qty,
    producedAt: iso(produced),
  });

  const batches: Batch[] = [
    batch("B-100", "RN-100", 200, "08:00"),
    batch("B-110", "RN-PRE", 200, "09:10"),
    batch("B-111", "RN-PRE", 200, "10:40"),
    batch("B-120", "RN-L2", 400, "09:00"),
    batch("B-121", "RN-L2", 400, "11:20"),
    batch("B-130", "RN-D", 600, "09:20"),
    batch("B-140", "RN-E", 250, "09:30"),
    batch("B-141", "RN-E", 250, "11:00"),
    batch("B-150", "RN-C", 360, "09:20"),
    batch("B-112", "RN-T14", 400, "12:40"),
    batch("B-113", "RN-T14", 400, "13:15"),
    batch("B-114", "RN-T14", 400, "13:45"),
    batch("B-115", "RN-T14B", 80, "14:40"),
    batch("B-116", "RN-T14", 250, "13:30"),
  ];

  const reworks: Rework[] = [
    {
      id: "R-17",
      qty: 40,
      parentBatchId: gaps.reworkMissing ? null : "B-100",
      parentCandidates: gaps.reworkMissing
        ? [
            { batchId: "B-115", weight: 0.42 },
            { batchId: "B-100", weight: 0.58 },
          ]
        : undefined,
    },
  ];

  const pallets: Pallet[] = [
    { id: "P1", contents: [{ sourceId: "B-112", qty: 400 }], packedAt: iso("14:10") },
    { id: "P2", contents: [{ sourceId: "B-113", qty: 400 }], packedAt: iso("14:20") },
    { id: "P3", contents: [{ sourceId: "B-114", qty: 400 }], packedAt: iso("14:35") },
    { id: "P4", contents: [{ sourceId: "B-120", qty: 400 }], packedAt: iso("12:40") },
    { id: "P5", contents: [{ sourceId: "B-121", qty: 400 }], packedAt: iso("13:00") },
    {
      id: "P6",
      contents: [
        { sourceId: "B-150", qty: 360 },
        { sourceId: "R-17", qty: 40 },
      ],
      packedAt: iso("14:45"),
    },
    { id: "P7", contents: [{ sourceId: "B-130", qty: 600 }], packedAt: iso("11:10") },
    { id: "P8", contents: [{ sourceId: "B-140", qty: 250 }], packedAt: iso("12:00") },
    gaps.packingMissing
      ? {
          id: "P9",
          contents: [],
          packedAt: iso("14:25"),
          packingListMissing: true,
          contentCandidates: [
            { sourceId: "B-141", qty: 250, weight: 0.9 },
            { sourceId: "B-116", qty: 250, weight: 0.1 },
          ],
        }
      : { id: "P9", contents: [{ sourceId: "B-141", qty: 250 }], packedAt: iso("14:25") },
  ];

  const orders: Order[] = [
    { id: "OEM-A", customer: "OEM-A", palletIds: ["P1", "P2", "P3"], qty: 1200, dispatchAt: iso("16:30") },
    { id: "OEM-B", customer: "OEM-B", palletIds: ["P4", "P5"], qty: 800, dispatchAt: iso("16:50") },
    { id: "OEM-C", customer: "OEM-C", palletIds: ["P6"], qty: 400, dispatchAt: iso("17:05") },
    { id: "OEM-D", customer: "OEM-D", palletIds: ["P7"], qty: 600, dispatchAt: iso("17:20") },
    { id: "OEM-E", customer: "OEM-E", palletIds: ["P8", "P9"], qty: 500, dispatchAt: iso("17:40") },
  ];

  const samples: RetainedSample[] = [
    {
      id: "S-L2",
      batchId: "B-121",
      label: "Line 2 retained shaft, same steel lot",
      detail: "One retained shaft from B-121, milled on M-4 with tool T-20 from lot SL-2291.",
    },
    {
      id: "S-PRE",
      batchId: "B-110",
      label: "Line 1 shaft from before the T-14 change",
      detail: "One retained shaft from B-110, milled on M-3 with the previous tool T-13.",
    },
  ];

  return {
    lots,
    machines,
    tools,
    runs,
    batches,
    reworks,
    pallets,
    orders,
    samples,
    failedBatchId: "B-112",
    detectedAt: iso("14:05"),
    reworkId: "R-17",
    missingPalletId: "P9",
    cleanParentId: "B-100",
    exposedParentId: "B-115",
    packingCleanId: "B-141",
    packingExposedId: "B-116",
  };
}

function batchAffected(
  batch: Batch,
  run: Run,
  fault: FaultSpec,
): boolean {
  if (Date.parse(batch.producedAt) < Date.parse(fault.startTime) && fault.type !== "material") return false;
  if (fault.type === "toolWear") return run.toolId === fault.target && Date.parse(batch.producedAt) >= Date.parse(fault.startTime);
  if (fault.type === "machine") return run.machineId === fault.target && Date.parse(batch.producedAt) >= Date.parse(fault.startTime);
  return run.lotId === fault.target;
}

export function generateGauge(plant: Plant, fault: FaultSpec, rng: () => number, sigma = 0.0028): GaugeReading[] {
  const readings: GaugeReading[] = [];
  const start = Date.parse(iso("10:00"));
  const end = Date.parse(plant.incident.detectedAt);
  const step = 5 * 60 * 1000;
  const faultMs = Date.parse(fault.startTime);
  const driftEnd = Date.parse(iso("14:05"));
  // A step the changepoint model can see, then a linear climb through the USL.
  const stepMm = 0.01;
  const driftSlope = 0.006 / Math.max(1, (driftEnd - faultMs) / 60000);

  for (let t = start; t <= end; t += step) {
    const active = plant.runs.find((r) => r.machineId === "M-3" && Date.parse(r.start) <= t && Date.parse(r.end) >= t);
    const runId = active?.id ?? "RN-PRE";
    const affectedRun =
      !!active &&
      ((fault.type === "toolWear" && active.toolId === fault.target) ||
        (fault.type === "machine" && active.machineId === fault.target) ||
        (fault.type === "material" && active.lotId === fault.target));
    const minutes = (t - faultMs) / 60000;
    const mean = affectedRun && t >= faultMs ? stepMm + driftSlope * minutes : 0;
    readings.push({
      runId,
      machineId: "M-3",
      t: new Date(t).toISOString(),
      deviationMm: mean + gaussian(rng) * sigma,
    });
  }
  return readings;
}

function normalise(weights: number[]): number[] {
  const s = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.map((w) => w / s);
}

function generateRecords(
  built: Built,
  gaps: { reworkMissing: boolean; packingMissing: boolean; toolInNoteOnly: boolean },
): { records: SourceRecord[]; latents: LatentSpec[] } {
  const link = (from: string, to: string, confidence: number, recordId: string, status: Link["status"]): Link => ({
    from,
    to,
    confidence,
    sourceRecordId: recordId,
    status,
  });

  const erpLinks: Link[] = [];
  for (const run of built.runs) {
    erpLinks.push(link(run.lotId, run.id, 0.99, "REC-ERP", "confirmed"));
    erpLinks.push(link(run.id, run.machineId, 0.99, "REC-ERP", "confirmed"));
    erpLinks.push(link(run.id, run.toolId, 0.99, "REC-ERP", "confirmed"));
  }
  for (const batch of built.batches) erpLinks.push(link(batch.runId, batch.id, 0.99, "REC-ERP", "confirmed"));
  for (const pallet of built.pallets) {
    if (pallet.packingListMissing) continue;
    for (const c of pallet.contents) erpLinks.push(link(c.sourceId, pallet.id, 0.97, "REC-ERP", "confirmed"));
  }
  for (const order of built.orders) {
    for (const pid of order.palletIds) erpLinks.push(link(pid, order.id, 0.99, "REC-ERP", "confirmed"));
  }

  const records: SourceRecord[] = [
    {
      id: "REC-ERP",
      kind: "erp",
      format: "csv",
      title: "ERP batch and pallet export",
      snippet: "lot,run,machine,tool,batch,pallet,order\nSL-2291,RN-T14,M-3,T-14,B-112,P1,OEM-A\n…",
      extractedLinks: erpLinks,
    },
    {
      id: "REC-TOOL",
      kind: "toolLog",
      format: gaps.toolInNoteOnly ? "text" : "csv",
      title: gaps.toolInNoteOnly ? "Tool change only in a handover note" : "Tool-change log",
      snippet: gaps.toolInNoteOnly
        ? "11:40 M-3 tool swapped, new one marked T-14 on the board. Log sheet not updated."
        : "11:40,M-3,T-13,off\n11:40,M-3,T-14,on",
      extractedLinks: [
        link("M-3", "T-14", gaps.toolInNoteOnly ? 0.62 : 0.99, "REC-TOOL", gaps.toolInNoteOnly ? "uncertain" : "confirmed"),
      ],
    },
    {
      id: "REC-INSP",
      kind: "inspection",
      format: "csv",
      title: "CMM result OS-22",
      snippet: "14:05,L1 CMM,OS-22,B-112,bore,+0.019,FAIL,USL +0.015",
      extractedLinks: [link("INSP-OS22", "B-112", 0.99, "REC-INSP", "confirmed")],
    },
  ];

  const latents: LatentSpec[] = [];

  if (gaps.reworkMissing) {
    const weights = normalise([0.42, 0.58]);
    records.push({
      id: "REC-REWORK",
      kind: "reworkSheet",
      format: "pdfScan",
      title: "Rework sheet R-17",
      snippet: "R-17   40 shafts   OS-22\nParent batch: ________   (stamp illegible)\nMargin: \"afternoon?\"",
      extractedLinks: [
        link("R-17", "B-115", weights[0], "REC-REWORK", "uncertain"),
        link("R-17", "B-100", weights[1], "REC-REWORK", "uncertain"),
      ],
    });
    records.push({
      id: "REC-NOTE",
      kind: "operatorNote",
      format: "text",
      title: "Shift handover note",
      snippet: "R-17 might be the afternoon T-14 run. Register not filled. — Line 1 lead",
      extractedLinks: [link("R-17", "B-115", 0.4, "REC-NOTE", "uncertain")],
    });
    latents.push({
      id: "Z-R17",
      kind: "reworkParent",
      label: "Parent of rework R-17",
      askable: true,
      askWho: "Line 1 supervisor",
      recordId: "REC-REWORK",
      subjectId: "R-17",
      options: [
        { id: "shift-b", label: "Shift B · tool T-14 · batch B-115", batchId: "B-115", qty: 40, prior: weights[0] },
        { id: "shift-a", label: "Shift A · tool T-11 · batch B-100", batchId: "B-100", qty: 40, prior: weights[1] },
      ],
    });
  } else {
    records.push({
      id: "REC-REWORK",
      kind: "reworkSheet",
      format: "csv",
      title: "Rework sheet R-17",
      snippet: "R-17,40,parent,B-100",
      extractedLinks: [link("R-17", "B-100", 0.99, "REC-REWORK", "confirmed")],
    });
  }

  if (gaps.packingMissing) {
    const weights = normalise([0.9, 0.1]);
    records.push({
      id: "REC-PACK",
      kind: "packingList",
      format: "photo",
      title: "Pallet P9 packing list",
      snippet: "Photo of an empty clipboard at the dispatch bay. No list for P9.",
      extractedLinks: [
        link("P9", "B-141", weights[0], "REC-PACK", "missing"),
        link("P9", "B-116", weights[1], "REC-PACK", "missing"),
      ],
    });
    latents.push({
      id: "Z-P9",
      kind: "palletContents",
      label: "Contents of pallet P9",
      askable: false,
      askWho: "Dispatch clerk",
      recordId: "REC-PACK",
      subjectId: "P9",
      options: [
        { id: "clean", label: "B-141 · lot SL-2288 · Line 2", batchId: "B-141", qty: 250, prior: weights[0] },
        { id: "exposed", label: "B-116 · lot SL-2291 · tool T-14", batchId: "B-116", qty: 250, prior: weights[1] },
      ],
    });
  } else {
    records.push({
      id: "REC-PACK",
      kind: "packingList",
      format: "csv",
      title: "Pallet P9 packing list",
      snippet: "P9,B-141,250",
      extractedLinks: [link("B-141", "P9", 0.99, "REC-PACK", "confirmed")],
    });
  }

  return { records, latents };
}

function pickFault(rng: () => number): FaultSpec {
  const options: FaultSpec[] = [
    { type: "toolWear", target: "T-14", startTime: iso("11:40") },
    { type: "material", target: "SL-2291", startTime: iso("05:40") },
    { type: "machine", target: "M-3", startTime: iso("11:00") },
  ];
  return options[Math.floor(rng() * options.length)];
}

/**
 * A larger plant on the same lines and fault model. Pallet count is 10–20.
 * Up to four links stay uncertain (two rework parents, two packing lists),
 * drawn with the gap rate and capped so the posterior stays enumerable.
 * Every order leaves 45–90 minutes after the defect is found.
 */
function buildHard(seed: number, rng: () => number, rates: { rework: number; packing: number }): Built {
  const base = buildSkeleton({ reworkMissing: false, packingMissing: false });
  const nPallets = 10 + ((seed - 1) % 11);
  const extraSources: { runId: string; produced: string }[] = [
    { runId: "RN-T14", produced: "13:10" },
    { runId: "RN-L2", produced: "10:00" },
    { runId: "RN-100", produced: "08:10" },
    { runId: "RN-PRE", produced: "09:30" },
    { runId: "RN-D", produced: "08:50" },
    { runId: "RN-E", produced: "10:10" },
  ];
  const extraBatches: Batch[] = extraSources.map((source, index) => ({
    id: `HB-${index}`,
    runId: source.runId,
    qty: 160,
    producedAt: iso(source.produced),
  }));
  const batches = [...base.batches, ...extraBatches];
  const pallets: Pallet[] = [];
  for (let index = 0; index < nPallets; index++) {
    const batch = extraBatches[index % extraBatches.length];
    pallets.push({
      id: `H${index + 1}`,
      contents: [{ sourceId: batch.id, qty: 80 }],
      packedAt: iso("14:15"),
    });
  }

  const reworks: Rework[] = [];
  const candidates: { kind: "rework" | "packing"; slot: number }[] = [
    { kind: "rework", slot: 0 },
    { kind: "packing", slot: 1 },
    { kind: "rework", slot: 2 },
    { kind: "packing", slot: 3 },
    { kind: "rework", slot: 4 },
    { kind: "packing", slot: 5 },
  ];
  const opened = candidates.filter((candidate) => rng() < (candidate.kind === "rework" ? rates.rework : rates.packing)).slice(0, 4);
  opened.forEach((candidate, index) => {
    const affected = extraBatches[0];
    const cleanPool = [extraBatches[2], extraBatches[4], extraBatches[5]];
    const clean = cleanPool[index % cleanPool.length];
    const pallet = pallets[candidate.slot % pallets.length];
    if (candidate.kind === "rework") {
      const id = `RH-${index + 1}`;
      reworks.push({
        id,
        qty: 40,
        parentBatchId: null,
        parentCandidates: [
          { batchId: affected.id, weight: 0.45 },
          { batchId: clean.id, weight: 0.55 },
        ],
      });
      pallet.contents = [
        { sourceId: id, qty: 40 },
        { sourceId: clean.id, qty: 40 },
      ];
    } else {
      pallet.contents = [];
      pallet.packingListMissing = true;
      pallet.contentCandidates = [
        { sourceId: affected.id, qty: 80, weight: 0.55 },
        { sourceId: clean.id, qty: 80, weight: 0.45 },
      ];
    }
  });

  const orderCount = Math.max(2, Math.ceil(pallets.length / 2));
  const earliest = 45 + ((seed - 1) % 16);
  const latest = Math.min(90, earliest + 30);
  const orders: Order[] = [];
  for (let index = 0; index < orderCount; index++) {
    const members = pallets.filter((_, palletIndex) => palletIndex % orderCount === index);
    const minutes = earliest + Math.round(((latest - earliest) * index) / Math.max(1, orderCount - 1));
    const clamped = Math.min(90, Math.max(45, minutes));
    orders.push({
      id: `ORD-${index + 1}`,
      customer: `OEM-${String.fromCharCode(65 + (index % 26))}`,
      palletIds: members.map((pallet) => pallet.id),
      qty: members.reduce((sum, pallet) => sum + (pallet.contents.reduce((qty, content) => qty + content.qty, 0) || pallet.contentCandidates?.[0]?.qty || 0), 0),
      dispatchAt: new Date(Date.parse(base.detectedAt) + clamped * 60_000).toISOString(),
    });
  }

  const samples: RetainedSample[] = [
    ...base.samples,
    { id: "S-H1", batchId: "HB-0", label: "Retained shaft from HB-0", detail: "One shaft from HB-0." },
    { id: "S-H2", batchId: "HB-2", label: "Retained shaft from HB-2", detail: "One shaft from HB-2." },
    { id: "S-H3", batchId: "HB-1", label: "Retained shaft from HB-1", detail: "One shaft from HB-1." },
  ];

  return {
    ...base,
    batches,
    reworks,
    pallets,
    orders,
    samples,
    reworkId: reworks[0]?.id ?? base.reworkId,
    missingPalletId: pallets.find((pallet) => pallet.packingListMissing)?.id ?? base.missingPalletId,
  };
}

function hardLatents(built: Built): LatentSpec[] {
  const latents: LatentSpec[] = [];
  for (const rework of built.reworks) {
    if (rework.parentBatchId || !rework.parentCandidates?.length) continue;
    latents.push({
      id: `Z-${rework.id}`,
      kind: "reworkParent",
      label: `Parent of rework ${rework.id}`,
      askable: true,
      askWho: "Line 1 supervisor",
      recordId: `REC-${rework.id}`,
      subjectId: rework.id,
      options: rework.parentCandidates.map((candidate, index) => ({
        id: `parent-${index}`,
        label: candidate.batchId,
        batchId: candidate.batchId,
        qty: rework.qty,
        prior: candidate.weight,
      })),
    });
  }
  for (const pallet of built.pallets) {
    if (!pallet.packingListMissing || !pallet.contentCandidates?.length) continue;
    latents.push({
      id: `Z-${pallet.id}`,
      kind: "palletContents",
      label: `Contents of pallet ${pallet.id}`,
      askable: false,
      askWho: "Dispatch clerk",
      recordId: `REC-${pallet.id}`,
      subjectId: pallet.id,
      options: pallet.contentCandidates.map((candidate, index) => ({
        id: index === 0 ? "first" : "second",
        label: candidate.sourceId,
        batchId: candidate.sourceId,
        qty: candidate.qty,
        prior: candidate.weight,
      })),
    });
  }
  return latents;
}

export function createPlant(seed: number, config: PlantConfig = {}): PlantBundle {
  if (config.scenario === "hard") return createHardPlant(seed, config);
  const rng = mulberry32(seed);
  const canonical = seed === DEMO_SEED && !config.fault && !config.gapRates;
  const gaps: GapRates = { ...DEFAULT_GAPS, ...config.gapRates };
  const gapFlags = canonical
    ? { reworkMissing: true, packingMissing: true, toolInNoteOnly: true }
    : {
        reworkMissing: rng() < gaps.reworkParent,
        packingMissing: rng() < gaps.packingList,
        toolInNoteOnly: rng() < gaps.toolNoteOnly,
      };
  const fault: FaultSpec = config.fault ?? (canonical ? { type: "toolWear", target: "T-14", startTime: iso("11:40") } : pickFault(rng));
  const theta = config.theta ?? 0.8;
  const epsilon = config.epsilon ?? 1e-6;

  const built = buildSkeleton({ reworkMissing: gapFlags.reworkMissing, packingMissing: gapFlags.packingMissing });
  const { records, latents } = generateRecords(built, gapFlags);

  const runById = new Map(built.runs.map((r) => [r.id, r]));
  const inspections: InspectionResult[] = [
    {
      id: "INSP-OS22",
      batchId: built.failedBatchId,
      t: built.detectedAt,
      pass: false,
      deviationMm: 0.019,
      partNumber: "OS-22",
    },
  ];

  const plant: Plant = {
    seed,
    lots: built.lots,
    machines: built.machines,
    tools: built.tools,
    runs: built.runs,
    batches: built.batches,
    reworks: built.reworks,
    pallets: built.pallets,
    orders: built.orders,
    gauges: [],
    inspections,
    records,
    latents,
    samples: built.samples,
    incident: {
      displayId: seed === DEMO_SEED ? "INC-0417" : `INC-${String(seed).padStart(4, "0")}`,
      partNumber: "OS-22",
      defect: "bore oversize",
      detectedAt: built.detectedAt,
      station: "Line 1 CMM",
      failedBatchId: built.failedBatchId,
      failedInspectionId: "INSP-OS22",
      uslMm: 0.015,
    },
  };
  plant.gauges = generateGauge(plant, fault, rng);

  const defectiveByBatch: Record<string, number> = {};
  for (const batch of plant.batches) {
    const run = runById.get(batch.runId)!;
    const rate = batchAffected(batch, run, fault) ? theta : epsilon;
    let defects = 0;
    if (config.simulateDefects !== false) {
      for (let i = 0; i < batch.qty; i++) if (rng() < rate) defects++;
    }
    defectiveByBatch[batch.id] = defects;
  }

  const latentTruth: Record<string, string> = {};
  if (latents.find((l) => l.id === "Z-R17")) latentTruth["Z-R17"] = "shift-a";
  if (latents.find((l) => l.id === "Z-P9")) latentTruth["Z-P9"] = "clean";

  const sampleDefective: Record<string, boolean> = {};
  for (const sample of plant.samples) {
    const batch = plant.batches.find((b) => b.id === sample.batchId)!;
    const run = runById.get(batch.runId)!;
    const rate = batchAffected(batch, run, fault) ? theta : epsilon;
    sampleDefective[sample.id] = config.simulateDefects === false ? false : rng() < rate;
  }

  const groundTruth: GroundTruth = {
    faultType: fault.type,
    targetId: fault.target,
    startTime: fault.startTime,
    theta,
    epsilon,
    defectiveByBatch,
    latentTruth,
    sampleDefective,
  };

  return { plant, groundTruth };
}

function createHardPlant(seed: number, config: PlantConfig): PlantBundle {
  const rng = mulberry32(seed);
  const gaps: GapRates = { ...DEFAULT_GAPS, ...config.gapRates };
  const fault: FaultSpec = config.fault ?? pickFault(rng);
  const theta = config.theta ?? 0.8;
  const epsilon = config.epsilon ?? 1e-6;
  const built = buildHard(seed, rng, { rework: gaps.reworkParent, packing: gaps.packingList });
  const latents = hardLatents(built);
  const records: SourceRecord[] = [
    {
      id: "REC-ERP",
      kind: "erp",
      format: "csv",
      title: "ERP batch and pallet export",
      snippet: "Hard scenario. Recorded links are on the plant; open latents are listed separately.",
      extractedLinks: [],
    },
  ];
  const runById = new Map(built.runs.map((run) => [run.id, run]));
  const plant: Plant = {
    seed,
    lots: built.lots,
    machines: built.machines,
    tools: built.tools,
    runs: built.runs,
    batches: built.batches,
    reworks: built.reworks,
    pallets: built.pallets,
    orders: built.orders,
    gauges: [],
    inspections: [
      {
        id: "INSP-OS22",
        batchId: built.failedBatchId,
        t: built.detectedAt,
        pass: false,
        deviationMm: 0.019,
        partNumber: "OS-22",
      },
    ],
    records,
    latents,
    samples: built.samples,
    incident: {
      displayId: `INC-H${String(seed).padStart(4, "0")}`,
      partNumber: "OS-22",
      defect: "bore oversize",
      detectedAt: built.detectedAt,
      station: "Line 1 CMM",
      failedBatchId: built.failedBatchId,
      failedInspectionId: "INSP-OS22",
      uslMm: 0.015,
    },
  };
  plant.gauges = generateGauge(plant, fault, rng);

  const defectiveByBatch: Record<string, number> = {};
  for (const batch of plant.batches) {
    const run = runById.get(batch.runId);
    if (!run) continue;
    const rate = batchAffected(batch, run, fault) ? theta : epsilon;
    let defects = 0;
    if (config.simulateDefects !== false) {
      for (let unit = 0; unit < batch.qty; unit++) if (rng() < rate) defects += 1;
    }
    defectiveByBatch[batch.id] = defects;
  }

  const latentTruth: Record<string, string> = {};
  for (const latent of latents) {
    let draw = rng();
    let chosen = latent.options[latent.options.length - 1]?.id ?? "";
    for (const option of latent.options) {
      draw -= option.prior;
      if (draw <= 0) {
        chosen = option.id;
        break;
      }
    }
    latentTruth[latent.id] = chosen;
  }

  const sampleDefective: Record<string, boolean> = {};
  for (const sample of plant.samples) {
    const batch = plant.batches.find((item) => item.id === sample.batchId);
    const run = batch ? runById.get(batch.runId) : undefined;
    const rate = batch && run && batchAffected(batch, run, fault) ? theta : epsilon;
    sampleDefective[sample.id] = config.simulateDefects === false ? false : rng() < rate;
  }

  return {
    plant,
    groundTruth: {
      faultType: fault.type,
      targetId: fault.target,
      startTime: fault.startTime,
      theta,
      epsilon,
      defectiveByBatch,
      latentTruth,
      sampleDefective,
    },
  };
}

export function initialEvidence(plant: Plant): EvidenceItem[] {
  const inspection = plant.inspections.find((i) => !i.pass) ?? plant.inspections[0];
  return [
    {
      id: "ev-failure",
      type: "failure",
      inspectionId: inspection.id,
      batchId: inspection.batchId,
      at: inspection.t,
    },
  ];
}

export function indexPlant(plant: Plant) {
  return {
    runById: new Map(plant.runs.map((r) => [r.id, r])),
    batchById: new Map(plant.batches.map((b) => [b.id, b])),
    palletById: new Map(plant.pallets.map((p) => [p.id, p])),
    orderById: new Map(plant.orders.map((o) => [o.id, o])),
    toolById: new Map(plant.tools.map((t) => [t.id, t])),
    machineById: new Map(plant.machines.map((m) => [m.id, m])),
    reworkById: new Map(plant.reworks.map((r) => [r.id, r])),
    sampleById: new Map(plant.samples.map((s) => [s.id, s])),
    latentById: new Map(plant.latents.map((l) => [l.id, l])),
  };
}

export type PlantIndex = ReturnType<typeof indexPlant>;
