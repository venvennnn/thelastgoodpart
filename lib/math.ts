/** Seeded PRNG and small numerical helpers shared by the simulator and inference. */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(rng: () => number): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Lanczos log-gamma, sufficient for the Student-t predictive in BOCPD. */
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

export function lgamma(z: number): number {
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
  z -= 1;
  let x = LANCZOS[0];
  for (let i = 1; i < LANCZOS.length; i++) x += LANCZOS[i] / (z + i);
  const t = z + LANCZOS.length - 1.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

export function logSumExp(values: number[]): number {
  let max = -Infinity;
  for (const v of values) if (v > max) max = v;
  if (!Number.isFinite(max)) return -Infinity;
  let sum = 0;
  for (const v of values) sum += Math.exp(v - max);
  return max + Math.log(sum);
}

/** P(at least one defect) = 1 − (1 − q)^n, stable for tiny q and large n. */
export function probAtLeastOne(q: number, n: number): number {
  if (n <= 0 || q <= 0) return 0;
  if (q >= 1) return 1;
  const logNone = n * Math.log1p(-q);
  if (logNone < -40) return 1;
  return -Math.expm1(logNone);
}

export function clamp01(p: number): number {
  if (p < 0) return 0;
  if (p > 1) return 1;
  return p;
}

export function hoursBetween(earlierIso: string, laterIso: string): number {
  return (Date.parse(laterIso) - Date.parse(earlierIso)) / 3_600_000;
}

export function weibullCdf(hours: number, k: number, lambdaHours: number): number {
  if (hours <= 0 || lambdaHours <= 0 || k <= 0) return 0;
  return -Math.expm1(-Math.pow(hours / lambdaHours, k));
}
