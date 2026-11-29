import { describe, expect, it } from "vitest";
import { createPlant, initialEvidence } from "./plant";

describe("simulator", () => {
  it("reproduces the demo scenario from seed 2036", () => {
    const { plant, groundTruth } = createPlant(2036);
    expect(plant.incident.displayId).toBe("INC-0417");
    expect(plant.incident.partNumber).toBe("OS-22");
    expect(plant.incident.failedBatchId).toBe("B-112");
    expect(plant.orders.map((o) => o.customer)).toEqual(["OEM-A", "OEM-B", "OEM-C", "OEM-D", "OEM-E"]);
    expect(plant.reworks.find((r) => r.id === "R-17")?.parentBatchId).toBeNull();
    expect(plant.pallets.find((p) => p.id === "P9")?.packingListMissing).toBe(true);
    expect(plant.tools.find((t) => t.id === "T-14")?.changedAt).toContain("11:40");
    expect(groundTruth.faultType).toBe("toolWear");
    expect(groundTruth.targetId).toBe("T-14");
    expect(groundTruth.latentTruth["Z-R17"]).toBe("shift-a");
    expect(groundTruth.sampleDefective["S-L2"]).toBe(false);
    expect(plant.gauges.length).toBeGreaterThan(20);
    const again = createPlant(2036);
    expect(again.plant.gauges.map((g) => g.deviationMm)).toEqual(plant.gauges.map((g) => g.deviationMm));
    expect(initialEvidence(plant)).toHaveLength(1);
  });

  it("does not put ground truth on the plant object", () => {
    const { plant } = createPlant(2036);
    expect(JSON.stringify(plant)).not.toContain("latentTruth");
    expect(JSON.stringify(plant)).not.toContain("defectiveByBatch");
  });
});
