import type { ExposureStatus } from "@/lib/types";

export type StationKind = "lot" | "machine" | "cmm" | "rework" | "pallet" | "truck";

export type PathStyle = "documented" | "partial" | "missing";

export interface Station {
  id: string;
  kind: StationKind;
  /** World position on the floor. x is east, z is south. */
  x: number;
  z: number;
  label: string;
  tone: ExposureStatus | "neutral" | "alert";
  /** Soft glow under exposed pallets. */
  glow: boolean;
  /** Footprint in metres: width, height, depth. */
  size: [number, number, number];
}

export interface FloorPath {
  id: string;
  points: [number, number][];
  style: PathStyle;
}

export interface FloorMap {
  stations: Station[];
  paths: FloorPath[];
  /** Pan limits for the camera target, in world units. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  truckId: string;
}

export interface FloorOrderInput {
  id: string;
  p: number;
  status: ExposureStatus;
}
