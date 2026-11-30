import { describe, expect, it } from "vitest";
import { buildMesh, verifyPacket } from "./mesh";

describe("mesh signatures", () => {
  it("verifies a real signature and rejects a tampered packet", () => {
    const mesh = buildMesh({ exposure: 0.2, exposedShafts: 400, issuedAt: "2026-03-18T14:05:00.000Z" });
    expect(mesh.packet.verified).toBe(true);
    expect(verifyPacket(mesh.packet)).toBe(true);
    const tampered = { ...mesh.packet, packet: { ...mesh.packet.packet, exposure: 0.99 } };
    expect(verifyPacket(tampered)).toBe(false);
    expect(mesh.federated.plants).toHaveLength(4);
    expect(Number.isFinite(mesh.federated.gain)).toBe(true);
    expect(mesh.inspectCount).toBe(Math.ceil(400 / mesh.shaftsPerVehicle));
  });
});
