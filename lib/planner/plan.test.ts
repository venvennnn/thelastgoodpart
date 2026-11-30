import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "../assumptions";
import { bocpd } from "../changepoint/bocpd";
import { createPlant, initialEvidence } from "../sim/plant";
import { rankActions } from "../voi/rank";
import { buildPlan } from "./plan";

describe("planner", () => {
  it("starts on the best one-step action and finishes under 300 ms", () => {
    const { plant } = createPlant(2036);
    const evidence = initialEvidence(plant);
    const cp = bocpd(
      plant.gauges.filter((g) => g.machineId === "M-3").map((g) => ({ t: g.t, value: g.deviationMm })),
      DEFAULT_ASSUMPTIONS.bocpdRunLength,
    );
    const ctx = { plant, evidence, assumptions: DEFAULT_ASSUMPTIONS, changepoint: cp, minutesLeft: () => 120, nowIso: plant.incident.detectedAt };
    const started = performance.now();
    const plan = buildPlan(ctx, 3);
    const elapsed = performance.now() - started;
    const best = rankActions(ctx)[0];
    expect(plan.root?.actionId).toBe(best.id);
    expect(plan.root?.title).toBe(best.title);
    expect(plan.expectedMinutes).toBeGreaterThan(0);
    expect(plan.spareMinutes).not.toBeNull();
    expect(elapsed).toBeLessThan(300);
  });
});
