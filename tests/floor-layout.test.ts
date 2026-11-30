import { describe, expect, it } from "vitest";
import { buildFloorMap } from "@/components/floor3d/layout";
import { createPlant, initialEvidence } from "@/lib/sim/plant";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import { buildFloorModel } from "@/lib/view";

function demoMap() {
  const { plant } = createPlant(2036);
  const model = buildFloorModel(plant, initialEvidence(plant), DEFAULT_ASSUMPTIONS, () => 180);
  const orders = model.posterior.orders.map((order) => ({ id: order.orderId, p: order.p, status: order.status }));
  return { plant, map: buildFloorMap(plant, orders) };
}

describe("floor layout", () => {
  it("places each line in machine order from the plant", () => {
    const { map } = demoMap();
    const at = (id: string) => map.stations.find((station) => station.id === id)!;
    expect(at("M-1").x).toBeLessThan(at("M-2").x);
    expect(at("M-2").x).toBeLessThan(at("M-3").x);
    expect(at("M-1").z).toBeCloseTo(at("M-3").z);
    expect(at("M-4").z).toBeCloseTo(at("M-6").z);
    expect(at("M-4").z).not.toBeCloseTo(at("M-1").z);
    expect(at("M-4").x).toBeLessThan(at("M-5").x);
  });

  it("draws a documented path for a held pallet and a dashed path when a record is missing", () => {
    const { map } = demoMap();
    const documented = map.paths.find((path) => path.id === "P1");
    const missing = map.paths.find((path) => path.id === "P9");
    const rework = map.paths.find((path) => path.id === "P6");
    expect(documented?.style).toBe("documented");
    expect(missing?.style).toBe("missing");
    expect(rework?.style).toBe("missing");
    expect(map.stations.find((station) => station.id === "P1")?.glow).toBe(true);
  });

  it("uses a simulator pos when a record has one", () => {
    const { plant, map } = demoMap();
    const machines = plant.machines.map((machine) => (machine.id === "M-1" ? Object.assign({}, machine, { pos: [80, -30] }) : machine));
    const moved = buildFloorMap({ ...plant, machines }, []);
    const before = map.stations.find((station) => station.id === "M-2")!;
    const after = moved.stations.find((station) => station.id === "M-2")!;
    const m1 = moved.stations.find((station) => station.id === "M-1")!;
    expect(m1.x - after.x).not.toBeCloseTo(map.stations.find((station) => station.id === "M-1")!.x - before.x);
    expect(m1.x).not.toBeCloseTo(after.x);
  });
});
