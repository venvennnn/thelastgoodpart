/** Scenario timestamps are UTC. Display the clock time written into them. */
export function formatHm(iso: string): string {
  return iso.slice(11, 16);
}

export function intervalLabel(interval: [string, string]): string {
  const start = formatHm(interval[0]);
  const end = formatHm(interval[1]);
  if (start === end) return start;
  return `${start}–${end}`;
}

export function formatDuration(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Map a scenario timestamp onto the wall clock, anchored at incident creation. */
export function wallTime(createdAt: number, detectedAt: string, scenarioIso: string): number {
  return createdAt + (Date.parse(scenarioIso) - Date.parse(detectedAt));
}

export function formatInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}
