export type ID = string;

export interface MaterialLot {
  id: ID;
  receivedAt: string;
  supplier: string;
}

export interface Machine {
  id: ID;
  line: "L1" | "L2";
  lastPmAt: string;
}

export interface Tool {
  id: ID;
  machineId: ID;
  changedAt: string;
  /** When the tool was taken off the machine. Absent if it is still cutting. */
  removedAt?: string;
}

export interface Run {
  id: ID;
  machineId: ID;
  toolId: ID;
  lotId: ID;
  shift: "A" | "B" | "C";
  start: string;
  end: string;
}

export interface Batch {
  id: ID;
  runId: ID;
  qty: number;
  producedAt: string;
}

export interface Rework {
  id: ID;
  qty: number;
  parentBatchId: ID | null;
  parentCandidates?: { batchId: ID; weight: number }[];
}

export interface PalletContent {
  sourceId: ID;
  qty: number;
}

export interface Pallet {
  id: ID;
  contents: PalletContent[];
  packedAt: string;
  packingListMissing?: boolean;
  /** Used only when the packing list is missing. Weights are extraction confidences. */
  contentCandidates?: { sourceId: ID; qty: number; weight: number }[];
}

export interface Order {
  id: ID;
  customer: string;
  palletIds: ID[];
  qty: number;
  dispatchAt: string;
}

export interface GaugeReading {
  runId: ID;
  machineId: ID;
  t: string;
  deviationMm: number;
}

export interface InspectionResult {
  id: ID;
  batchId: ID;
  t: string;
  pass: boolean;
  deviationMm?: number;
  partNumber?: string;
}

export interface Link {
  from: ID;
  to: ID;
  confidence: number;
  sourceRecordId: ID;
  status: "confirmed" | "uncertain" | "missing";
}

export type RecordKind = "erp" | "toolLog" | "inspection" | "reworkSheet" | "packingList" | "operatorNote";
export type RecordFormat = "csv" | "xlsx" | "pdfScan" | "photo" | "text";

export interface SourceRecord {
  id: ID;
  kind: RecordKind;
  format: RecordFormat;
  title: string;
  snippet: string;
  extractedLinks: Link[];
}

export interface LatentOption {
  id: string;
  label: string;
  batchId: ID;
  qty: number;
  prior: number;
}

export interface LatentSpec {
  id: string;
  kind: "reworkParent" | "palletContents";
  label: string;
  askable: boolean;
  askWho: string;
  recordId: string;
  /** Entity the latent is about: rework id or pallet id. */
  subjectId: string;
  options: LatentOption[];
}

export interface RetainedSample {
  id: string;
  batchId: ID;
  label: string;
  detail: string;
}

export interface IncidentMeta {
  displayId: string;
  partNumber: string;
  defect: string;
  detectedAt: string;
  station: string;
  failedBatchId: string;
  failedInspectionId: string;
  uslMm: number;
}

export interface Plant {
  seed: number;
  lots: MaterialLot[];
  machines: Machine[];
  tools: Tool[];
  runs: Run[];
  batches: Batch[];
  reworks: Rework[];
  pallets: Pallet[];
  orders: Order[];
  gauges: GaugeReading[];
  inspections: InspectionResult[];
  records: SourceRecord[];
  latents: LatentSpec[];
  samples: RetainedSample[];
  incident: IncidentMeta;
}

export type FaultType = "toolWear" | "material" | "machine";

export interface GroundTruth {
  faultType: FaultType;
  targetId: string;
  startTime: string;
  theta: number;
  epsilon: number;
  /** Realised defective shafts per batch id (Bernoulli draws). Never read by inference. */
  defectiveByBatch: Record<string, number>;
  /** latent id → option id */
  latentTruth: Record<string, string>;
  /** sample id → whether that retained shaft is defective */
  sampleDefective: Record<string, boolean>;
}

export interface PlantBundle {
  plant: Plant;
  groundTruth: GroundTruth;
}

export type EvidenceItem =
  | { id: string; type: "failure"; inspectionId: string; batchId: string; at: string }
  | { id: string; type: "test"; sampleId: string; batchId: string; pass: boolean; at: string }
  | {
      id: string;
      type: "answer";
      latentId: string;
      optionId: string;
      reliability: number;
      at: string;
      rawText?: string;
    }
  | { id: string; type: "record"; latentId: string; optionId: string; at: string; recordId?: string };

export type ExposureStatus = "hold" | "undecided" | "clear";

export interface Assumptions {
  holdCostPerUnitHour: number;
  escapeCostPerDefective: number;
  /** Orders with exposure above this are held. The cost rule does not apply to them. */
  maxShipExposure: number;
  truckMissPenalty: number;
  holdHours: number;
  thresholdHold: number;
  thresholdClear: number;
  sensitivity: number;
  specificity: number;
  supervisorReliability: number;
  theta: number;
  epsilon: number;
  weibullK: number;
  weibullLambdaHours: number;
  materialRate: number;
  machineRate: number;
  noneRate: number;
  testMinutes: number;
  fetchMinutes: number;
  askMinutes: number;
  /** BOCPD expected run length, in observations. Hazard is 1 / this. */
  bocpdRunLength: number;
  /** Anomaly score at or above this is Watch. Demo threshold. */
  anomalyWatch: number;
  /** Anomaly score at or above this is Drift. Demo threshold. */
  anomalyDrift: number;
  weibullSource: "assumed" | "validation";
}
