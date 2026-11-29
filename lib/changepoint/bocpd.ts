import { lgamma, logSumExp } from "../math";

/**
 * Bayesian online changepoint detection (Adams & MacKay, 2007).
 * Gaussian observations, unknown mean and variance, Normal-Gamma conjugate
 * prior, constant hazard 1/λ.
 *
 * The returned posterior is over the start time of the current regime — the
 * most recent changepoint — given the whole series.
 */

export interface NormalGamma {
  kappa: number;
  mu: number;
  alpha: number;
  beta: number;
}

export interface ChangepointResult {
  times: string[];
  /** Posterior mass that the current regime started at this timestamp. */
  posterior: number[];
  mapTime: string;
  /** Highest-posterior-density interval covering `mass` (default 90%). */
  interval: [string, string];
  mass: number;
}

const DEFAULT_PRIOR: NormalGamma = { kappa: 2, mu: 0, alpha: 2, beta: 1e-5 };

function update(prior: NormalGamma, x: number): NormalGamma {
  const kappa = prior.kappa + 1;
  const mu = (prior.kappa * prior.mu + x) / kappa;
  const alpha = prior.alpha + 0.5;
  const beta = prior.beta + (prior.kappa * (x - prior.mu) ** 2) / (2 * kappa);
  return { kappa, mu, alpha, beta };
}

function logPredictive(x: number, prior: NormalGamma): number {
  const nu = 2 * prior.alpha;
  const scale2 = (prior.beta * (prior.kappa + 1)) / (prior.alpha * prior.kappa);
  const z = (x - prior.mu) ** 2 / (nu * scale2);
  return (
    lgamma((nu + 1) / 2) -
    lgamma(nu / 2) -
    0.5 * Math.log(nu * Math.PI * scale2) -
    ((nu + 1) / 2) * Math.log(1 + z)
  );
}

export function bocpd(
  series: { t: string; value: number }[],
  hazardRunLength = 60,
  prior: NormalGamma = DEFAULT_PRIOR,
  mass = 0.9,
): ChangepointResult {
  if (series.length === 0) {
    const now = new Date(0).toISOString();
    return { times: [now], posterior: [1], mapTime: now, interval: [now, now], mass };
  }
  const hazard = 1 / Math.max(2, hazardRunLength);
  let logR = [0];
  let stats: NormalGamma[] = [{ ...prior }];

  for (const point of series) {
    const logPred = stats.map((s) => logPredictive(point.value, s));
    const growth = new Array<number>(stats.length + 1).fill(-Infinity);
    const cpTerms: number[] = [];
    for (let r = 0; r < stats.length; r++) {
      const base = logR[r] + logPred[r];
      growth[r + 1] = base + Math.log(1 - hazard);
      cpTerms.push(base + Math.log(hazard));
    }
    const logNew = [logSumExp(cpTerms), ...growth.slice(1)];
    const norm = logSumExp(logNew);
    logR = logNew.map((v) => v - norm);
    const next: NormalGamma[] = [{ ...prior }];
    for (let r = 0; r < stats.length; r++) next.push(update(stats[r], point.value));
    stats = next;
  }

  // logR[r] is the filtered run length after the last observation.
  // r counts observations in the current regime, so the regime started at
  // index T - r. r = 0 is the "changepoint on the newest point" hypothesis
  // and starts at the last index.
  const T = series.length;
  const posterior = new Array<number>(T).fill(0);
  for (let r = 0; r < logR.length; r++) {
    const start = r === 0 ? T - 1 : T - r;
    if (start >= 0 && start < T) posterior[start] += Math.exp(logR[r]);
  }
  const total = posterior.reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < T; i++) posterior[i] /= total;

  let mapIndex = 0;
  for (let i = 1; i < T; i++) if (posterior[i] > posterior[mapIndex]) mapIndex = i;

  const order = posterior.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
  let covered = 0;
  const chosen: number[] = [];
  for (const item of order) {
    chosen.push(item.i);
    covered += item.p;
    if (covered >= mass) break;
  }
  const lo = Math.min(...chosen);
  const hi = Math.max(...chosen);

  return {
    times: series.map((s) => s.t),
    posterior,
    mapTime: series[mapIndex].t,
    interval: [series[lo].t, series[hi].t],
    mass,
  };
}

/** Collapse a fine posterior onto bins of `binMs`, dropping near-zero bins. */
export function discretise(
  result: ChangepointResult,
  binMs = 5 * 60 * 1000,
  minMass = 0.004,
): { t: string; p: number }[] {
  const bins = new Map<number, number>();
  for (let i = 0; i < result.times.length; i++) {
    const key = Math.floor(Date.parse(result.times[i]) / binMs) * binMs;
    bins.set(key, (bins.get(key) ?? 0) + result.posterior[i]);
  }
  const entries = [...bins.entries()]
    .map(([ms, p]) => ({ t: new Date(ms).toISOString(), p }))
    .filter((b) => b.p >= minMass)
    .sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const s = entries.reduce((a, b) => a + b.p, 0) || 1;
  return entries.map((e) => ({ t: e.t, p: e.p / s }));
}
