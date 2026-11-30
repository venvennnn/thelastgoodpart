import { z } from "zod";
import type { Assumptions, ExposureStatus } from "./types";

/**
 * Demo assumptions. Every one of these is a knob, not a measured plant constant.
 * The Settings page labels them as such. Weibull defaults are replaced when
 * /public/validation/toolwear.json exists.
 */
export const DEFAULT_ASSUMPTIONS: Assumptions = {
  holdCostPerUnitHour: 0.5,
  escapeCostPerDefective: 40,
  maxShipExposure: 0.02,
  truckMissPenalty: 4000,
  holdHours: 6,
  thresholdHold: 0.5,
  thresholdClear: 0.15,
  sensitivity: 0.95,
  specificity: 0.99,
  supervisorReliability: 0.9,
  theta: 0.8,
  epsilon: 1e-6,
  weibullK: 2,
  weibullLambdaHours: 4.2,
  materialRate: 0.2,
  machineRate: 0.12,
  noneRate: 0.05,
  testMinutes: 18,
  fetchMinutes: 12,
  askMinutes: 5,
  bocpdRunLength: 800,
  anomalyWatch: 0.3,
  anomalyDrift: 0.6,
  weibullSource: "assumed",
};

const num = z.number().finite();

export const assumptionsSchema = z.object({
  holdCostPerUnitHour: num.nonnegative(),
  escapeCostPerDefective: num.nonnegative(),
  maxShipExposure: num.gte(0).lte(1),
  truckMissPenalty: num.nonnegative(),
  holdHours: num.positive(),
  thresholdHold: num.gt(0).lte(1),
  thresholdClear: num.gte(0).lt(1),
  sensitivity: num.gt(0).lte(1),
  specificity: num.gt(0).lte(1),
  supervisorReliability: num.gt(0).lte(1),
  theta: num.gt(0).lt(1),
  epsilon: num.gt(0).lt(0.05),
  weibullK: num.positive(),
  weibullLambdaHours: num.positive(),
  materialRate: num.positive(),
  machineRate: num.positive(),
  noneRate: num.positive(),
  testMinutes: num.positive(),
  fetchMinutes: num.positive(),
  askMinutes: num.positive(),
  bocpdRunLength: num.positive(),
  anomalyWatch: num.gt(0).lt(1),
  anomalyDrift: num.gt(0).lte(1),
  weibullSource: z.enum(["assumed", "validation"]),
});

export function statusOf(p: number, assumptions: Assumptions): ExposureStatus {
  if (p >= assumptions.thresholdHold) return "hold";
  if (p < assumptions.thresholdClear) return "clear";
  return "undecided";
}

export const STATUS_COLOR = {
  hold: { stroke: "#D92D20", fill: "#FDE3E0", left: "#F2B3AC", right: "#F7C9C3", text: "#B42318", label: "Hold" },
  undecided: {
    stroke: "#D98E04",
    fill: "#FFF1D1",
    left: "#F2D38A",
    right: "#F7E0A8",
    text: "#8A5A00",
    label: "Undecided",
  },
  clear: { stroke: "#1D6FD1", fill: "#DCEBFB", left: "#A9CBF2", right: "#C2DAF6", text: "#1D5FA0", label: "Clear to ship" },
} as const;
