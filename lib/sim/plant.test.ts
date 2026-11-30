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

  it("builds a larger plant with a short clock when asked", () => {
    const fault = { type: "toolWear" as const, target: "T-14", startTime: "2026-03-18T11:40:00.000Z" };
    const gapRates = { reworkParent: 0.5, packingList: 0.5, toolNoteOnly: 0.5 };
    for (const seed of [1, 11, 12]) {
      const { plant, groundTruth } = createPlant(seed, { scenario: "hard", fault, gapRates, simulateDefects: true });
      expect(plant.pallets.length).toBeGreaterThanOrEqual(10);
      expect(plant.pallets.length).toBeLessThanOrEqual(20);
      expect(plant.latents.length).toBeLessThanOrEqual(4);
      const detected = Date.parse(plant.incident.detectedAt);
      for (const order of plant.orders) {
        const minutes = (Date.parse(order.dispatchAt) - detected) / 60_000;
        expect(minutes).toBeGreaterThanOrEqual(45);
        expect(minutes).toBeLessThanOrEqual(90);
      }
      const again = createPlant(seed, { scenario: "hard", fault, gapRates, simulateDefects: true });
      expect(again.plant.pallets.map((pallet) => pallet.id)).toEqual(plant.pallets.map((pallet) => pallet.id));
      expect(again.groundTruth.defectiveByBatch).toEqual(groundTruth.defectiveByBatch);
    }
    expect(createPlant(2036).plant.pallets.map((pallet) => pallet.id)).toEqual(["P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9"]);
  });
});
