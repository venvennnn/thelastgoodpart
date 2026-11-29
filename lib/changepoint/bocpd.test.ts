import { describe, expect, it } from "vitest";
import { bocpd } from "./bocpd";
import { mulberry32, gaussian } from "../math";

describe("BOCPD", () => {
  it("puts the changepoint near a planted mean shift", () => {
    const rng = mulberry32(7);
    const series = [];
    const start = Date.parse("2026-03-18T10:00:00.000Z");
    for (let i = 0; i < 60; i++) {
      const mean = i >= 24 ? 3 : 0;
      series.push({ t: new Date(start + i * 60_000).toISOString(), value: mean + gaussian(rng) * 0.3 });
    }
    const result = bocpd(series, 80);
    const map = Date.parse(result.mapTime);
    const truth = Date.parse(series[24].t);
    const mapIndex = result.times.findIndex((t) => t === result.mapTime);
    expect(mapIndex).toBe(24);
    expect(Math.abs(map - truth)).toBe(0);
    const mass = result.posterior.reduce((s, p) => s + p, 0);
    expect(mass).toBeCloseTo(1, 6);
    expect(Date.parse(result.interval[0])).toBeLessThanOrEqual(Date.parse(result.interval[1]));
  });
});
