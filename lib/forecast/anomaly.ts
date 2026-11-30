/**
 * Anomaly score in [0, 1] for one gauge stream.
 * Combines a standardised residual of the latest point against the early
 * baseline with how far the recent slope has moved, in those same units.
 */
export function anomalyScore(values: number[]): number | null {
  if (values.length < 8) return null;
  const cut = Math.max(4, Math.floor(values.length * 0.6));
  const base = values.slice(0, cut);
  const mu = base.reduce((s, v) => s + v, 0) / base.length;
  const variance = base.reduce((s, v) => s + (v - mu) ** 2, 0) / Math.max(1, base.length - 1);
  // Floor at the gauge noise used by the simulator, so a tiny sample cannot score as a drift.
  const sd = Math.max(0.002, Math.sqrt(variance));
  const z = Math.abs(values[values.length - 1] - mu) / sd;
  const recent = values.slice(-3);
  const climb = Math.max(0, (recent[recent.length - 1] - recent[0]) / sd);
  const squash = (v: number) => 1 - Math.exp(-v / 2);
  return Math.max(0, Math.min(1, 0.7 * squash(z) + 0.3 * squash(climb)));
}

export type StreamBand = "normal" | "watch" | "drift";

export function bandOf(score: number, watch: number, drift: number): StreamBand {
  if (score >= drift) return "drift";
  if (score >= watch) return "watch";
  return "normal";
}
