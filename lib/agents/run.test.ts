import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "../assumptions";
import { bocpd } from "../changepoint/bocpd";
import { infer } from "../infer/posterior";
import { createPlant, initialEvidence } from "../sim/plant";
import { rankActions } from "../voi/rank";
import { agentSnapshot } from "./run";

describe("agents", () => {
  it("names the next action and asks for approval only after an order clears", () => {
    const { plant } = createPlant(2036);
    const evidence = initialEvidence(plant);
    const cp = bocpd(
      plant.gauges.filter((g) => g.machineId === "M-3").map((g) => ({ t: g.t, value: g.deviationMm })),
      DEFAULT_ASSUMPTIONS.bocpdRunLength,
    );
    const posterior = infer(plant, evidence, DEFAULT_ASSUMPTIONS, cp);
    const actions = rankActions({ plant, evidence, assumptions: DEFAULT_ASSUMPTIONS, changepoint: cp, minutesLeft: () => 120 });
    const snap = agentSnapshot(plant, evidence, posterior, actions, 2);
    expect(snap.units[0].task).toContain(actions[0].title);
    expect(snap.release?.orderId).toBe("OEM-D");
    expect(snap.release?.mode).toBe("approve");
    expect(snap.feed[0].text).toContain(plant.incident.displayId);
  });
});