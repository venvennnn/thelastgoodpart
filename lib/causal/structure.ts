import { mulberry32, gaussian } from "../math";
import type { EvidenceItem } from "../types";

export interface CausalNode {
  id: string;
  title: string;
  subtitle: string;
}

export interface CausalEdge {
  from: string;
  to: string;
  /** Standardised direct effect on simulated rows from the known graph. */
  effect: number;
  ruledOut: boolean;
}

export interface CausalFix {
  title: string;
  detail: string;
  effect: number;
}

export interface CausalView {
  nodes: CausalNode[];
  edges: CausalEdge[];
  fixes: CausalFix[];
  note: string;
}

interface Row {
  hardness: number;
  coolant: number;
  late: number;
  wear: number;
  spindle: number;
  bore: number;
}

/** Rows from the known generating graph. This is not a discovered graph. */
function simulateRows(n: number, seed: number): Row[] {
  const rng = mulberry32(seed);
  const rows: Row[] = [];
  for (let i = 0; i < n; i++) {
    const hardness = gaussian(rng);
    const coolant = gaussian(rng);
    const late = rng() < 0.3 ? 1 : 0;
    const wear = 0.55 * hardness + 0.45 * late + 0.1 * coolant + gaussian(rng) * 0.35;
    const spindle = 0.65 * wear + gaussian(rng) * 0.3;
    const bore = 0.75 * wear + 0.05 * hardness + 0.12 * spindle + gaussian(rng) * 0.25;
    rows.push({ hardness, coolant, late, wear, spindle, bore });
  }
  return rows;
}

function center(xs: number[]): number[] {
  const mu = xs.reduce((s, x) => s + x, 0) / xs.length;
  return xs.map((x) => x - mu);
}

/** Multiple regression slopes. Columns and y are centered, so there is no intercept. */
function slopes(y: number[], columns: number[][]): number[] {
  const k = columns.length;
  const n = y.length;
  const a: number[][] = Array.from({ length: k }, () => Array(k + 1).fill(0));
  for (let r = 0; r < k; r++) {
    for (let c = 0; c < k; c++) {
      let dot = 0;
      for (let i = 0; i < n; i++) dot += columns[r][i] * columns[c][i];
      a[r][c] = dot;
    }
    let dot = 0;
    for (let i = 0; i < n; i++) dot += columns[r][i] * y[i];
    a[r][k] = dot;
  }
  for (let col = 0; col < k; col++) {
    let pivot = col;
    for (let r = col + 1; r < k; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const div = a[col][col] || 1e-9;
    for (let c = col; c <= k; c++) a[col][c] /= div;
    for (let r = 0; r < k; r++) {
      if (r === col) continue;
      const factor = a[r][col];
      for (let c = col; c <= k; c++) a[r][c] -= factor * a[col][c];
    }
  }
  return a.map((row) => row[k]);
}

export function causalView(evidence: EvidenceItem[], seed = 2036): CausalView {
  const rows = simulateRows(400, seed);
  const col = (key: keyof Row) => center(rows.map((row) => row[key]));
  const bore = col("bore");
  const wear = col("wear");
  const [wearOnBore, hardnessOnBore, spindleOnBore] = slopes(bore, [col("wear"), col("hardness"), col("spindle")]);
  const [hardnessOnWear, lateOnWear, coolantOnWear] = slopes(wear, [col("hardness"), col("late"), col("coolant")]);
  const [wearOnSpindle] = slopes(col("spindle"), [col("wear")]);
  const materialRuledOut = evidence.some((item) => item.type === "test" && item.pass && item.sampleId === "S-L2");

  const edges: CausalEdge[] = [
    { from: "hardness", to: "wear", effect: hardnessOnWear, ruledOut: false },
    { from: "late", to: "wear", effect: lateOnWear, ruledOut: false },
    { from: "coolant", to: "wear", effect: coolantOnWear, ruledOut: false },
    { from: "wear", to: "spindle", effect: wearOnSpindle, ruledOut: false },
    { from: "wear", to: "bore", effect: wearOnBore, ruledOut: false },
    { from: "spindle", to: "bore", effect: spindleOnBore, ruledOut: false },
    { from: "hardness", to: "bore", effect: hardnessOnBore, ruledOut: materialRuledOut },
  ];

  const fixes: CausalFix[] = [
    {
      title: "Replace the T-14 insert now",
      detail: "The largest direct effect on bore, on these simulated rows, is tool wear.",
      effect: Math.abs(wearOnBore),
    },
    {
      title: "Move tool changes away from the shift handover",
      detail: "A late change raises wear on the generating graph.",
      effect: Math.abs(lateOnWear),
    },
    {
      title: "Tighten the hardness check on lot SL-2291",
      detail: "Hardness raises wear. The direct hardness-to-bore path is small.",
      effect: Math.abs(hardnessOnWear),
    },
  ].sort((a, b) => b.effect - a.effect);

  return {
    nodes: [
      { id: "hardness", title: "Steel hardness", subtitle: "lot SL-2291" },
      { id: "coolant", title: "Coolant concentration", subtitle: "Line 1 sump" },
      { id: "late", title: "Late tool change", subtitle: "Shift handover" },
      { id: "wear", title: "Tool wear", subtitle: "T-14 insert" },
      { id: "spindle", title: "Spindle temperature", subtitle: "M-3" },
      { id: "bore", title: "Bore diameter", subtitle: "outcome" },
    ],
    edges,
    fixes,
    note: "Effects are least-squares slopes on 400 simulated rows from the known generating graph. PC/GES has not been run, so there is no recovered graph and no structural Hamming distance yet.",
  };
}
