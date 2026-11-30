import { describe, expect, it } from "vitest";
import { DEFAULT_ASSUMPTIONS } from "../assumptions";
import { bocpd } from "../changepoint/bocpd";
import { createPlant, initialEvidence } from "../sim/plant";
import { explanationTrace, hypothesisProbability, infer } from "./posterior";

function demo() {
  const bundle = createPlant(2036);
  const cp = bocpd(
    bundle.plant.gauges.map((g) => ({ t: g.t, value: g.deviationMm })),
    DEFAULT_ASSUMPTIONS.bocpdRunLength,
  );
  return { ...bundle, cp };
}

describe("inference", () => {
  it("is a normalised distribution and is deterministic", () => {
    const { plant, cp } = demo();
    const evidence = initialEvidence(plant);
    const a = infer(plant, evidence, DEFAULT_ASSUMPTIONS, cp);
    const b = infer(plant, evidence, DEFAULT_ASSUMPTIONS, cp);
    const sum = a.weights.reduce((s, w) => s + w, 0);
    expect(sum).toBeCloseTo(1, 8);
    expect(a.orders.map((o) => o.p)).toEqual(b.orders.map((o) => o.p));
  });

  it("keeps an unrelated order near the background rate and holds the failed order", () => {
    const { plant, cp } = demo();
    const posterior = infer(plant, initialEvidence(plant), DEFAULT_ASSUMPTIONS, cp);
    const byId = Object.fromEntries(posterior.orders.map((o) => [o.orderId, o]));
    expect(byId["OEM-D"].p).toBeLessThan(0.02);
    expect(byId["OEM-D"].status).toBe("clear");
    expect(byId["OEM-A"].status).toBe("hold");
    expect(byId["OEM-A"].p).toBeGreaterThan(0.5);
    expect(byId["OEM-B"].status).toBe("undecided");
    expect(byId["OEM-C"].status).toBe("undecided");
    expect(byId["OEM-E"].status).toBe("clear");
    expect(cp.mapTime).toBe("2026-03-18T11:40:00.000Z");
    expect(Date.parse(cp.interval[1]) - Date.parse(cp.interval[0])).toBeLessThan(15 * 60 * 1000);
  });

  it("lowers P(material) and clears OEM-B after a pass on the Line 2 sample", () => {
    const { plant, cp } = demo();
    const before = infer(plant, initialEvidence(plant), DEFAULT_ASSUMPTIONS, cp);
    const after = infer(
      plant,
      [
        ...initialEvidence(plant),
        { id: "t", type: "test", sampleId: "S-L2", batchId: "B-121", pass: true, at: plant.incident.detectedAt },
      ],
      DEFAULT_ASSUMPTIONS,
      cp,
    );
    expect(hypothesisProbability(after, "material", "SL-2291")).toBeLessThan(hypothesisProbability(before, "material", "SL-2291"));
    expect(after.orders.find((o) => o.orderId === "OEM-B")?.status).toBe("clear");
  });

  it("collapses a latent when the supervisor is certain, and that clears or holds OEM-C", () => {
    const { plant, cp } = demo();
    const base = initialEvidence(plant);
    const certain = { ...DEFAULT_ASSUMPTIONS, supervisorReliability: 1 };
    const shiftA = infer(
      plant,
      [...base, { id: "a", type: "answer", latentId: "Z-R17", optionId: "shift-a", reliability: 1, at: plant.incident.detectedAt }],
      certain,
      cp,
    );
    const shiftB = infer(
      plant,
      [...base, { id: "b", type: "answer", latentId: "Z-R17", optionId: "shift-b", reliability: 1, at: plant.incident.detectedAt }],
      certain,
      cp,
    );
    const marginA = shiftA.latentMarginals.find((l) => l.latentId === "Z-R17")!;
    expect(marginA.options.find((o) => o.id === "shift-a")?.probability).toBeCloseTo(1, 6);
    expect(marginA.options.find((o) => o.id === "shift-b")?.probability).toBeCloseTo(0, 6);
    expect(shiftA.orders.find((o) => o.orderId === "OEM-C")?.status).toBe("clear");
    expect(shiftB.orders.find((o) => o.orderId === "OEM-C")?.status).toBe("hold");
  });

  it("builds an explanation trace whose last step matches the current exposure", () => {
    const { plant, cp } = demo();
    const evidence = initialEvidence(plant);
    const posterior = infer(plant, evidence, DEFAULT_ASSUMPTIONS, cp);
    const trace = explanationTrace(plant, evidence, DEFAULT_ASSUMPTIONS, cp, "OEM-A");
    expect(trace.length).toBeGreaterThan(1);
    expect(trace[trace.length - 1].p).toBeCloseTo(posterior.orders.find((o) => o.orderId === "OEM-A")!.p, 8);
    expect(trace[0].p).toBeLessThan(trace[trace.length - 1].p);
  });
});
