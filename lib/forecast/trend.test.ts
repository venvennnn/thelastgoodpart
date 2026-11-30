import { describe, expect, it } from "vitest";
import { anomalyScore, bandOf } from "./anomaly";
import { linearForecast } from "./trend";

describe("forecast and anomaly", () => {
  it("puts a rising series across the limit", () => {
    const points = Array.from({ length: 8 }, (_, i) => ({
      t: new Date(Date.parse("2026-03-18T12:00:00.000Z") + i * 10 * 60 * 1000).toISOString(),
      y: 0.002 * i,
    }));
    const forecast = linearForecast(points, 0.02);
    expect(forecast).not.toBeNull();
    expect(forecast!.slopePerHour).toBeGreaterThan(0);
    expect(forecast!.hoursToUsl).not.toBeNull();
    expect(forecast!.hoursToUsl!).toBeGreaterThan(0);
    expect(forecast!.horizon[0].high).toBeGreaterThan(forecast!.horizon[0].low);
  });

  it("scores a jump higher than a flat stream", () => {
    const flat = anomalyScore([0, 0.001, -0.001, 0.0005, 0, 0.0002, 0.0001, -0.0004]);
    const jumped = anomalyScore([0, 0.001, -0.001, 0.0005, 0, 0.0002, 0.02, 0.03]);
    expect(flat).not.toBeNull();
    expect(jumped!).toBeGreaterThan(flat!);
    expect(bandOf(jumped!, 0.3, 0.6)).not.toBe("normal");
  });
});
