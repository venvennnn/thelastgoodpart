import { formatHm } from "../clock";
import type { Posterior } from "../infer/posterior";
import type { EvidenceItem, Plant } from "../types";

export interface DraftClaim {
  text: string;
  recordIds: string[];
}

export interface D3Draft {
  title: string;
  claims: DraftClaim[];
  source: "evidence-log" | "gemini";
}

/**
 * Containment section written only from records that exist on the incident.
 * The Gemini route may replace the prose, but every claim still has to cite
 * one of these record ids or it is dropped.
 */
export function draftFromEvidence(plant: Plant, evidence: EvidenceItem[], posterior: Posterior): D3Draft {
  const known = new Set(plant.records.map((r) => r.id));
  const cite = (...ids: string[]) => ids.filter((id) => known.has(id));
  const failed = plant.incident;
  const held = posterior.orders.filter((o) => o.status !== "clear");
  const clear = posterior.orders.filter((o) => o.status === "clear");
  const claims: DraftClaim[] = [
    {
      text: `On ${formatHm(failed.detectedAt)} the ${failed.station} rejected ${failed.partNumber} for ${failed.defect}. The part is recorded against batch ${failed.failedBatchId}.`,
      recordIds: cite("REC-INSP"),
    },
    {
      text: `Tool T-14 was fitted to machine M-3 at ${formatHm(plant.tools.find((t) => t.id === "T-14")?.changedAt ?? failed.detectedAt)}. Batches ${["B-112", "B-113", "B-114"].filter((id) => plant.batches.some((b) => b.id === id)).join(", ")} were cut on that tool from lot SL-2291.`,
      recordIds: cite("REC-TOOL", "REC-ERP"),
    },
    {
      text: `Containment right now: ${held.map((o) => `${o.customer} (${o.status}, exposure ${o.p.toFixed(2)})`).join("; ") || "no order is on hold"}. ${clear.map((o) => o.customer).join(", ") || "No order"} ${clear.length === 1 ? "is" : "are"} clear to ship.`,
      recordIds: cite("REC-ERP", "REC-INSP"),
    },
  ];

  const test = evidence.find((e) => e.type === "test");
  if (test && test.type === "test") {
    const sample = plant.samples.find((s) => s.id === test.sampleId);
    claims.push({
      text: `A retained shaft (${sample?.label ?? test.sampleId}) was measured and recorded as ${test.pass ? "pass" : "fail"}.`,
      recordIds: cite("REC-INSP"),
    });
  }
  const answer = evidence.find((e) => e.type === "answer" && e.latentId === "Z-R17");
  if (answer && answer.type === "answer") {
    const option = plant.latents.find((l) => l.id === "Z-R17")?.options.find((o) => o.id === answer.optionId);
    claims.push({
      text: `The Line 1 supervisor answered the R-17 question: ${option?.label ?? answer.optionId}.`,
      recordIds: cite("REC-REWORK", "REC-NOTE"),
    });
  }
  const record = evidence.find((e) => e.type === "record");
  if (record && record.type === "record") {
    const latent = plant.latents.find((l) => l.id === record.latentId);
    const option = latent?.options.find((o) => o.id === record.optionId);
    claims.push({
      text: `A missing record was recovered for ${latent?.label ?? record.latentId}: ${option?.label ?? record.optionId}.`,
      recordIds: cite(record.recordId ?? latent?.recordId ?? "REC-PACK"),
    });
  }
  if (plant.reworks.some((r) => r.id === "R-17" && !r.parentBatchId) && !answer && !evidence.some((e) => e.type === "record" && e.latentId === "Z-R17")) {
    claims.push({
      text: "Rework batch R-17 has no confirmed parent. The exposure on the pallet that contains it stays uncertain until the sheet or the supervisor resolves it.",
      recordIds: cite("REC-REWORK", "REC-NOTE"),
    });
  }
  if (plant.pallets.some((p) => p.id === "P9" && p.packingListMissing) && !evidence.some((e) => e.type === "record" && e.latentId === "Z-P9")) {
    claims.push({
      text: "Pallet P9 has no packing list. Its contents are carried as a latent, not dropped from the lineage.",
      recordIds: cite("REC-PACK"),
    });
  }

  return {
    title: `8D D3 — containment for ${failed.displayId}`,
    claims: claims.filter((c) => c.recordIds.length > 0),
    source: "evidence-log",
  };
}

export function keepCitedClaims(draft: D3Draft, plant: Plant): D3Draft {
  const known = new Set(plant.records.map((r) => r.id));
  return {
    ...draft,
    claims: draft.claims
      .map((claim) => ({ ...claim, recordIds: claim.recordIds.filter((id) => known.has(id)) }))
      .filter((claim) => claim.recordIds.length > 0 && claim.text.trim().length > 0),
  };
}
