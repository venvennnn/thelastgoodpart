/** Bayesian linear trend on post-change gauge readings, conjugate normal errors. */

export interface TrendPoint {
  t: string;
  y: number;
}

export interface TrendForecast {
  /** Slope in millimetres per hour. */
  slopePerHour: number;
  /** Level at the last observation, millimetres. */
  levelMm: number;
  sigma: number;
  n: number;
  /** Hours from the last observation until the mean crosses the USL. Null if the slope is not climbing. */
  hoursToUsl: number | null;
  lastMs: number;
  /** Future hours (0 = last observation) with the predictive mean and a 90% band. */
  horizon: { hours: number; mean: number; low: number; high: number }[];
}

function mean(xs: number[]): number {
  return xs.reduce((s, x) => s + x, 0) / xs.length;
}

/**
 * Ordinary least squares with a flat prior, which is the posterior mean of a
 * vague normal-inverse-gamma linear model. The band is the 90% predictive
 * interval using residual variance.
 */
export function linearForecast(points: TrendPoint[], usl: number, horizonHours = 2): TrendForecast | null {
  if (points.length < 4) return null;
  const t0 = Date.parse(points[0].t);
  const hours = points.map((p) => (Date.parse(p.t) - t0) / 3_600_000);
  const ys = points.map((p) => p.y);
  const xBar = mean(hours);
  const yBar = mean(ys);
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < hours.length; i++) {
    sxx += (hours[i] - xBar) ** 2;
    sxy += (hours[i] - xBar) * (ys[i] - yBar);
  }
  if (sxx < 1e-9) return null;
  const slope = sxy / sxx;
  const intercept = yBar - slope * xBar;
  let rss = 0;
  for (let i = 0; i < hours.length; i++) rss += (ys[i] - (intercept + slope * hours[i])) ** 2;
  const df = Math.max(1, points.length - 2);
  const sigma = Math.sqrt(rss / df);
  const lastH = hours[hours.length - 1];
  const level = intercept + slope * lastH;
  const z90 = 1.645;
  const horizon: TrendForecast["horizon"] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const h = (horizonHours * i) / steps;
    const x = lastH + h;
    const pred = intercept + slope * x;
    const leverage = 1 + 1 / points.length + (x - xBar) ** 2 / sxx;
    const band = z90 * sigma * Math.sqrt(leverage);
    horizon.push({ hours: h, mean: pred, low: pred - band, high: pred + band });
  }
  let hoursToUsl: number | null = null;
  if (level >= usl) hoursToUsl = 0;
  else if (slope > 1e-6) hoursToUsl = (usl - level) / slope;
  return {
    slopePerHour: slope,
    levelMm: level,
    sigma,
    n: points.length,
    hoursToUsl,
    lastMs: Date.parse(points[points.length - 1].t),
    horizon,
  };
}
