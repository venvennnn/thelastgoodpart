import { createPlant, DEMO_SEED, initialEvidence } from "../sim/plant";
import type { EvidenceItem, GroundTruth, Plant } from "../types";

export interface StoredIncident {
  id: string;
  createdAt: number;
  plant: Plant;
  evidence: EvidenceItem[];
  groundTruth: GroundTruth;
  pendingAsk?: { latentId: string; at: string };
  signature?: { name: string; at: string };
}

const globalStore = globalThis as unknown as { __tlgpIncidents?: Map<string, StoredIncident> };
const memory = (globalStore.__tlgpIncidents ??= new Map<string, StoredIncident>());

export function memoryGet(id: string): StoredIncident | null {
  return memory.get(id) ?? null;
}

export function memorySave(incident: StoredIncident): void {
  memory.set(incident.id, incident);
}

export function createDemoIncident(now = Date.now()): StoredIncident {
  const { plant, groundTruth } = createPlant(DEMO_SEED);
  return {
    id: "demo",
    createdAt: now,
    plant,
    evidence: initialEvidence(plant),
    groundTruth,
  };
}

export function publicIncident(incident: StoredIncident) {
  return {
    id: incident.id,
    createdAt: incident.createdAt,
    plant: incident.plant,
    evidence: incident.evidence,
    pendingAsk: incident.pendingAsk ?? null,
    signature: incident.signature ?? null,
  };
}
