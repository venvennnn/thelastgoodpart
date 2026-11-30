import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "../assumptions";
import { demoComparison } from "../bench/metrics";
import { bocpd } from "../changepoint/bocpd";
import { traceabilityDebt } from "../debt/debt";
import { infer } from "../infer/posterior";
import { createPlant, initialEvidence } from "../sim/plant";
import { rankActions } from "./rank";

describe("ranking and the demo comparison", () => {
  it("ranks a Line 2 test and a rework question, with a pass branch that clears OEM-B", () => {
    const { plant } = createPlant(2036);
    const cp = bocpd(
      plant.gauges.map((g) => ({ t: g.t, value: g.deviationMm })),
      DEFAULT_ASSUMPTIONS.bocpdRunLength,
    );
    const evidence = initialEvidence(plant);
    const detected = Date.parse(plant.incident.detectedAt);
    const ranked = rankActions({
      plant,
      evidence,
      assumptions: DEFAULT_ASSUMPTIONS,
      changepoint: cp,
      minutesLeft: (orderId) => {
        const order = plant.orders.find((o) => o.id === orderId)!;
        return (Date.parse(order.dispatchAt) - detected) / 60000;
      },
      nowIso: plant.incident.detectedAt,
    });
    expect(ranked[0].voiPerMin).toBeGreaterThan(0);
    expect(ranked.slice(0, 3).map((a) => a.id)).toEqual(expect.arrayContaining(["test-S-L2"]));
    const test = ranked.find((a) => a.id === "test-S-L2");
    expect(test).toBeTruthy();
    const pass = test!.outcomes.find((o) => o.evidence.type === "test" && o.evidence.pass);
    expect(pass?.statuses["OEM-B"]).toBe("clear");
    const ask = ranked.find((a) => a.id === "ask-Z-R17");
    expect(ask).toBeTruthy();
    const shiftA = ask!.outcomes.find((o) => o.evidence.type === "answer" && o.evidence.optionId === "shift-a");
    expect(shiftA?.statuses["OEM-C"]).toBe("clear");
    expect(infer(plant, evidence, DEFAULT_ASSUMPTIONS, cp).orders.find((o) => o.orderId === "OEM-A")?.status).toBe("hold");
  });

  it("holds less with the model than with the lot-or-shift rule on the demo seed", () => {
    const comparison = demoComparison(DEFAULT_ASSUMPTIONS);
    expect(comparison.baselineHeld).toBe(2650);
    expect(comparison.oursHeld).toBe(1200);
    expect(comparison.oursHeld).toBeLessThan(comparison.baselineHeld);
    expect(comparison.baseline.length).toBeGreaterThan(0);
    expect(comparison.ours.some((s) => s.tone === "exposed")).toBe(true);
    expect(comparison.baseline.some((s) => s.tone === "good")).toBe(true);
  });

  it("ranks traceability gaps without throwing", () => {
    const bundle = createPlant(2036);
    const debt = traceabilityDebt(bundle, DEFAULT_ASSUMPTIONS);
    expect(debt.length).toBeGreaterThan(0);
    expect(debt.some((d) => d.latentId === "Z-R17")).toBe(true);
  });
});
