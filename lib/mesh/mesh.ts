import * as ed from "@noble/ed25519";
import { sha512 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { mulberry32 } from "../math";

ed.hashes.sha512 = sha512;

export interface MeshCompany {
  id: string;
  tier: "T3" | "T2" | "T1" | "OEM" | "FIELD";
  name: string;
  role: string;
  publicKey: string;
}

export interface ExposurePacket {
  lot: string;
  finding: string;
  exposure: number;
  modelVersion: string;
  issuedBy: string;
  issuedAt: string;
}

export interface SignedPacket {
  packet: ExposurePacket;
  signature: string;
  publicKey: string;
  verified: boolean;
}

export interface FedAvgResult {
  plants: { name: string; fails: number; trials: number; alpha: number; beta: number }[];
  averaged: { alpha: number; beta: number };
  heldOut: { fails: number; trials: number };
  federatedLogLik: number;
  singlePlantLogLik: number;
  gain: number;
}

export interface MeshVehicle {
  vinMasked: string;
  line: string;
  inspect: boolean;
}

export interface MeshView {
  companies: MeshCompany[];
  packet: SignedPacket;
  federated: FedAvgResult;
  vehicles: MeshVehicle[];
  inspectCount: number;
  shaftsPerVehicle: number;
}

const COMPANIES: { id: string; tier: MeshCompany["tier"]; name: string; role: string }[] = [
  { id: "mill", tier: "T3", name: "Steel mill", role: "Supplier of lot SL-2291" },
  { id: "forge", tier: "T2", name: "Forging supplier", role: "Hardness on SL-2291" },
  { id: "plant", tier: "T1", name: "Machining plant", role: "Containment on the open orders" },
  { id: "oem", tier: "OEM", name: "Vehicle assembly", role: "Maps shafts to vehicles" },
  { id: "field", tier: "FIELD", name: "Vehicles", role: "Inspection list" },
];

function secretFor(id: string): Uint8Array {
  return sha512(new TextEncoder().encode(`tlgp-mesh-v3:${id}`)).slice(0, 32);
}

export function canonicalPacket(packet: ExposurePacket): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(packet));
}

export function signPacket(packet: ExposurePacket, issuerId: string): SignedPacket {
  const secret = secretFor(issuerId);
  const publicKey = bytesToHex(ed.getPublicKey(secret));
  const signature = bytesToHex(ed.sign(canonicalPacket(packet), secret));
  return { packet, signature, publicKey, verified: ed.verify(hexToBytes(signature), canonicalPacket(packet), hexToBytes(publicKey)) };
}

export function verifyPacket(signed: SignedPacket): boolean {
  try {
    return ed.verify(hexToBytes(signed.signature), canonicalPacket(signed.packet), hexToBytes(signed.publicKey));
  } catch {
    return false;
  }
}

function logLik(alpha: number, beta: number, fails: number, trials: number): number {
  const p = Math.min(0.999, Math.max(0.001, alpha / (alpha + beta)));
  return fails * Math.log(p) + (trials - fails) * Math.log(1 - p);
}

/** Four simulated plants, Beta(1, 1) priors, FedAvg of the posterior parameters. */
export function federatedPriors(seed = 2036): FedAvgResult {
  const names = ["Pithampur plant A", "Pithampur plant B", "Plant C", "Plant D"];
  const rng = mulberry32(seed);
  const plants = names.map((name) => {
    const trials = 80 + Math.floor(rng() * 40);
    const rate = 0.04 + rng() * 0.06;
    let fails = 0;
    for (let i = 0; i < trials; i++) if (rng() < rate) fails += 1;
    return { name, fails, trials, alpha: 1 + fails, beta: 1 + (trials - fails) };
  });
  const averaged = {
    alpha: plants.reduce((s, p) => s + p.alpha, 0) / plants.length,
    beta: plants.reduce((s, p) => s + p.beta, 0) / plants.length,
  };
  const holdTrials = 60;
  const holdRate = 0.07;
  let holdFails = 0;
  for (let i = 0; i < holdTrials; i++) if (rng() < holdRate) holdFails += 1;
  const federatedLogLik = logLik(averaged.alpha, averaged.beta, holdFails, holdTrials);
  const singlePlantLogLik = plants.reduce((s, p) => s + logLik(p.alpha, p.beta, holdFails, holdTrials), 0) / plants.length;
  return {
    plants,
    averaged,
    heldOut: { fails: holdFails, trials: holdTrials },
    federatedLogLik,
    singlePlantLogLik,
    gain: federatedLogLik - singlePlantLogLik,
  };
}

export function vehiclesFor(exposedShafts: number, seed = 2036, shaftsPerVehicle = 32): MeshVehicle[] {
  const count = Math.max(0, Math.ceil(exposedShafts / shaftsPerVehicle));
  const rng = mulberry32(seed + 17);
  const vehicles: MeshVehicle[] = [];
  for (let i = 0; i < count; i++) {
    const tail = String(1000 + Math.floor(rng() * 9000));
    vehicles.push({
      vinMasked: `VIN ••••• ${tail}`,
      line: i % 2 === 0 ? "Assembly line 2" : "Assembly line 1",
      inspect: true,
    });
  }
  return vehicles;
}

export function buildMesh(input: { exposure: number; exposedShafts: number; issuedAt: string }): MeshView {
  const companies = COMPANIES.map((company) => ({
    ...company,
    publicKey: bytesToHex(ed.getPublicKey(secretFor(company.id))),
  }));
  const packet = signPacket(
    {
      lot: "SL-2291",
      finding: "Material hypothesis raised on SL-2291",
      exposure: input.exposure,
      modelVersion: "sim-beta-1",
      issuedBy: "forge",
      issuedAt: input.issuedAt,
    },
    "forge",
  );
  const shaftsPerVehicle = 32;
  const vehicles = vehiclesFor(input.exposedShafts, 2036, shaftsPerVehicle);
  return {
    companies,
    packet,
    federated: federatedPriors(2036),
    vehicles: vehicles.slice(0, 6),
    inspectCount: vehicles.length,
    shaftsPerVehicle,
  };
}
