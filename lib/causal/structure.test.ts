import { describe, expect, it } from "vitest";
import { causalView } from "./structure";

describe("causal structure", () => {
  it("keeps tool wear as the strongest direct effect on bore", () => {
    const view = causalView([]);
    const wear = view.edges.find((edge) => edge.from === "wear" && edge.to === "bore");
    const direct = view.edges.find((edge) => edge.from === "hardness" && edge.to === "bore");
    expect(wear).toBeTruthy();
    expect(Math.abs(wear!.effect)).toBeGreaterThan(Math.abs(direct!.effect));
    expect(direct!.ruledOut).toBe(false);
    const after = causalView([{ id: "e", type: "test", sampleId: "S-L2", batchId: "B-121", pass: true, at: "2026-03-18T14:20:00.000Z" }]);
    expect(after.edges.find((edge) => edge.from === "hardness" && edge.to === "bore")?.ruledOut).toBe(true);
  });
});
