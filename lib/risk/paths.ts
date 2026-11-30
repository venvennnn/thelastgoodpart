import type { Plant } from "../types";
import type { Posterior } from "../infer/posterior";

export interface PropagationPath {
  label: string;
  mass: number;
  kind: string;
}

/** Posterior mass on each hypothesis, written as the lineage that hypothesis uses. */
export function propagationPaths(plant: Plant, posterior: Posterior): PropagationPath[] {
  const paths: PropagationPath[] = [];
  for (const hyp of posterior.hypotheses) {
    if (hyp.probability < 0.02) continue;
    if (hyp.kind === "toolWear") {
      const run = plant.runs.find((item) => item.toolId === hyp.target);
      const batch = plant.batches.find((item) => item.runId === run?.id);
      const pallet = batch ? plant.pallets.find((item) => item.contents.some((c) => c.sourceId === batch.id)) : undefined;
      const order = pallet ? plant.orders.find((item) => item.palletIds.includes(pallet.id)) : undefined;
      paths.push({
        kind: hyp.kind,
        mass: hyp.probability,
        label: [hyp.target, batch?.id, pallet?.id, order?.id].filter(Boolean).join(" → "),
      });
    } else if (hyp.kind === "material") {
      const run = plant.runs.find((item) => item.lotId === hyp.target && item.machineId.startsWith("M-4"));
      const batch = plant.batches.find((item) => item.runId === run?.id);
      const pallet = batch ? plant.pallets.find((item) => item.contents.some((c) => c.sourceId === batch.id)) : undefined;
      const order = pallet ? plant.orders.find((item) => item.palletIds.includes(pallet.id)) : undefined;
      paths.push({
        kind: hyp.kind,
        mass: hyp.probability,
        label: [hyp.target, run?.toolId, pallet?.id, order?.id].filter(Boolean).join(" → "),
      });
    } else if (hyp.kind === "machine") {
      paths.push({ kind: hyp.kind, mass: hyp.probability, label: `${hyp.target} → batches on that machine` });
    } else {
      paths.push({ kind: hyp.kind, mass: hyp.probability, label: "No shared cause" });
    }
  }
  return paths.sort((a, b) => b.mass - a.mass);
}
