import { bocpd } from "../changepoint/bocpd";
import { evaluateIncident, type PolicyMetrics } from "../bench/policies";
import { mulberry32 } from "../math";
import type { Assumptions, PlantBundle } from "../types";

export interface DebtItem {
  latentId: string;
  label: string;
  recordId: string;
  /** Extra good-shaft unit-hours held because this record was missing. */
  extraUnitHours: number;
  extraActions: number;
  extraEscapes: number;
}

/**
 * For each missing record, re-run the incident with that latent fixed to the
 * simulator's ground truth and compare held unit-hours. Ground truth is used
 * only here and in the benchmark — never by the live score.
 */
export function traceabilityDebt(bundle: PlantBundle, assumptions: Assumptions): DebtItem[] {
  const actual = evaluateIncident(bundle, assumptions, mulberry32(bundle.plant.seed + 99)).ours;
  const items: DebtItem[] = [];
  for (const latent of bundle.plant.latents) {
    const optionId = bundle.groundTruth.latentTruth[latent.id];
    if (!optionId) continue;
    const counterfactual = fixLatent(bundle, latent.id, optionId);
    const alt: PolicyMetrics = evaluateIncident(counterfactual, assumptions, mulberry32(bundle.plant.seed + 99)).ours;
    items.push({
      latentId: latent.id,
      label: latent.label,
      recordId: latent.recordId,
      extraUnitHours: actual.goodUnitHours - alt.goodUnitHours,
      extraActions: actual.actions - alt.actions,
      extraEscapes: actual.escapedDefectives - alt.escapedDefectives,
    });
  }
  return items.sort((a, b) => b.extraUnitHours - a.extraUnitHours);
}

function fixLatent(bundle: PlantBundle, latentId: string, optionId: string): PlantBundle {
  const plant = structuredClone(bundle.plant);
  const truth = structuredClone(bundle.groundTruth);
  const latent = plant.latents.find((l) => l.id === latentId);
  const option = latent?.options.find((o) => o.id === optionId);
  if (!latent || !option) return { plant, groundTruth: truth };
  if (latent.kind === "reworkParent") {
    const rework = plant.reworks.find((r) => r.id === latent.subjectId);
    if (rework) {
      rework.parentBatchId = option.batchId;
      rework.parentCandidates = undefined;
    }
  }
  if (latent.kind === "palletContents") {
    const pallet = plant.pallets.find((p) => p.id === latent.subjectId);
    if (pallet) {
      pallet.packingListMissing = false;
      pallet.contents = [{ sourceId: option.batchId, qty: option.qty }];
      pallet.contentCandidates = undefined;
    }
  }
  plant.latents = plant.latents.filter((l) => l.id !== latentId);
  delete truth.latentTruth[latentId];
  // The changepoint reads gauges; cloning keeps them. Drop the gap from records' status.
  for (const record of plant.records) {
    if (record.id !== latent.recordId) continue;
    for (const link of record.extractedLinks) {
      if (link.to === option.batchId || link.from === latent.subjectId) link.status = "confirmed";
    }
  }
  return { plant, groundTruth: truth };
}

export function suspectWindow(bundle: PlantBundle, assumptions: Assumptions) {
  return bocpd(
    bundle.plant.gauges.map((g) => ({ t: g.t, value: g.deviationMm })),
    assumptions.bocpdRunLength,
  );
}
