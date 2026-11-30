"use client";

import Link from "next/link";
import { DEFAULT_ASSUMPTIONS } from "@/lib/assumptions";
import type { Assumptions } from "@/lib/types";
import { useSettings } from "@/components/settings/store";
import { Mark } from "@/components/ui/Mark";

const FIELDS: { key: keyof Assumptions; label: string; step?: number }[] = [
  { key: "holdCostPerUnitHour", label: "Holding cost per shaft-hour", step: 0.1 },
  { key: "escapeCostPerDefective", label: "Escape cost per defective unit", step: 1 },
  { key: "maxShipExposure", label: "no knowingly nonconforming shipments", step: 0.01 },
  { key: "truckMissPenalty", label: "Truck-miss penalty per order", step: 100 },
  { key: "holdHours", label: "Hours a hold is assumed to last", step: 1 },
  { key: "thresholdHold", label: "Hold if exposure ≥", step: 0.01 },
  { key: "thresholdClear", label: "Clear if exposure <", step: 0.01 },
  { key: "sensitivity", label: "Test sensitivity", step: 0.01 },
  { key: "specificity", label: "Test specificity", step: 0.01 },
  { key: "supervisorReliability", label: "Supervisor reliability", step: 0.01 },
  { key: "theta", label: "Defect rate inside the affected set (θ)", step: 0.05 },
  { key: "epsilon", label: "Background defect rate (ε)", step: 0.000001 },
  { key: "weibullK", label: "Weibull shape k", step: 0.1 },
  { key: "weibullLambdaHours", label: "Weibull scale λ (hours)", step: 0.1 },
  { key: "materialRate", label: "Material base rate", step: 0.01 },
  { key: "machineRate", label: "Machine base rate", step: 0.01 },
  { key: "noneRate", label: "No-shared-cause base rate", step: 0.01 },
  { key: "testMinutes", label: "Test duration (minutes)", step: 1 },
  { key: "fetchMinutes", label: "Fetch duration (minutes)", step: 1 },
  { key: "askMinutes", label: "Ask duration (minutes)", step: 1 },
  { key: "bocpdRunLength", label: "Changepoint expected run length", step: 10 },
  { key: "anomalyWatch", label: "Anomaly watch threshold", step: 0.05 },
  { key: "anomalyDrift", label: "Anomaly drift threshold", step: 0.05 },
];

export default function SettingsPage() {
  const { assumptions, setAssumptions, reset } = useSettings();
  return (
    <div>
      <header className="border-b border-line">
        <div className="mx-auto flex min-h-[58px] max-w-floor items-center gap-3 px-5 sm:px-7">
          <Link href="/" className="flex items-center gap-2 text-ink no-underline"><Mark /><span className="font-semibold">The Last Good Part</span></Link>
          <span className="text-muted">Settings</span>
        </div>
      </header>
      <main className="mx-auto flex max-w-3xl flex-col gap-4 px-5 py-6 sm:px-7">
        <h1 className="m-0 text-[32px] font-semibold tracking-[-0.02em]">Demo assumptions</h1>
        <p className="m-0 text-[15px] leading-relaxed text-[#4A505B]">
          Every number here is a knob for the demo, not a measured industry constant.
          {assumptions.weibullSource === "assumed" ? " Weibull k and λ are assumed until /validation/toolwear.json is present." : " Weibull parameters were loaded from the validation file."}{" "}
          WhatsApp replies are scored with the defaults shipped in the app, so this browser and the webhook stay aligned when you leave these at {DEFAULT_ASSUMPTIONS.thresholdHold}.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map((field) => (
            <label key={field.key} className="rounded-panel border border-line bg-panel p-3 text-[13px]">
              <span className="text-muted">{field.label}</span>
              <input
                type="number"
                step={field.step}
                value={Number(assumptions[field.key])}
                onChange={(event) => setAssumptions({ ...assumptions, [field.key]: Number(event.target.value) })}
                className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-white px-2 font-mono"
              />
              <span className="font-mono text-[11px] text-faint">demo assumption</span>
            </label>
          ))}
        </div>
        <button type="button" onClick={reset} className="min-h-11 self-start rounded-full border border-line px-4">Reset to defaults</button>
      </main>
    </div>
  );
}
