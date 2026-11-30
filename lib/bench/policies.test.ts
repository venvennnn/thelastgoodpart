import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "../assumptions";
import { createPlant } from "../sim/plant";
import { benchmarkIncident, runPolicies, scoreIncident } from "./metrics";
import { holdAll, type PolicyRun } from "./policies";

describe("benchmark policies", () => {
  it("does not import the simulator's hidden labels", () => {
    const source = readFileSync(new URL("./policies.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/groundTruth|GroundTruth|defectiveByBatch|latentTruth|sampleDefective/);
  });

  it("holdAll never runs checks", () => {
    const bundle = benchmarkIncident(1);
    const run = holdAll(bundle.plant);
    expect(run.checks).toEqual([]);
    expect(run.policy).toBe("holdAll");
  });

  it("counts no escaped defects when every pallet is held", () => {
    const bundle = createPlant(11, { simulateDefects: true });
    const run: PolicyRun = {
      policy: "holdAll",
      checks: [],
      initialTop: null,
      exposures: [],
      decisions: bundle.plant.pallets.map((pallet) => ({
        palletId: pallet.id,
        orderId: bundle.plant.orders.find((order) => order.palletIds.includes(pallet.id))?.id ?? "",
        ship: false,
        releasedAt: null,
      })),
    };
    const score = scoreIncident(bundle, DEFAULT_ASSUMPTIONS, run);
    expect(score.escapedDefects).toBe(0);
    expect(score.shippedQty).toBe(0);
  });

  it("gives identical results for the same seed", () => {
    const seed = 4;
    const assumptions = DEFAULT_ASSUMPTIONS;
    const once = runPolicies(benchmarkIncident(seed), assumptions, seed);
    const twice = runPolicies(benchmarkIncident(seed), assumptions, seed);
    expect(twice.scores).toEqual(once.scores);
    expect(twice.runs.ours.checks.map((step) => step.actionId)).toEqual(once.runs.ours.checks.map((step) => step.actionId));
    expect(twice.runs.randomChecks.checks.map((step) => step.actionId)).toEqual(once.runs.randomChecks.checks.map((step) => step.actionId));
    expect(twice.runs.holdAll.checks).toEqual([]);
    expect(twice.runs.randomChecks.checks).toHaveLength(once.runs.ours.checks.length);
  }, 60_000);
});
