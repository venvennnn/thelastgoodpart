"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mark } from "@/components/ui/Mark";

const FILES = [
  { file: "changepoint_real.json", title: "Changepoint on real process signals", notebook: "01_changepoint_bosch_secom.ipynb" },
  { file: "toolwear.json", title: "Weibull tool-life fit", notebook: "02_toolwear_weibull.ipynb" },
  { file: "extraction.json", title: "Extraction on FUNSD forms", notebook: "03_extraction_funsd.ipynb" },
];

export default function ValidationPage() {
  const [found, setFound] = useState<Record<string, unknown | null>>({});

  useEffect(() => {
    let cancel = false;
    Promise.all(
      FILES.map(async (entry) => {
        const response = await fetch(`/validation/${entry.file}`, { cache: "no-store" });
        if (!response.ok) return [entry.file, null] as const;
        return [entry.file, await response.json()] as const;
      }),
    ).then((rows) => {
      if (!cancel) setFound(Object.fromEntries(rows));
    });
    return () => {
      cancel = true;
    };
  }, []);

  return (
    <div>
      <header className="border-b border-line">
        <div className="mx-auto flex min-h-[58px] max-w-floor items-center gap-3 px-5 sm:px-7">
          <Link href="/" className="flex items-center gap-2 text-ink no-underline"><Mark /><span className="font-semibold">The Last Good Part</span></Link>
          <span className="text-muted">Validation</span>
        </div>
      </header>
      <main className="mx-auto flex max-w-floor flex-col gap-4 px-5 py-6 sm:px-7">
        <h1 className="m-0 text-[32px] font-semibold tracking-[-0.02em]">Validation on real data</h1>
        <p className="m-0 max-w-3xl text-[15px] leading-relaxed text-[#4A505B]">
          The containment story — lots, pallets, customer orders — is simulated. No public dataset links a steel lot to a waiting truck. These notebooks check each method on real measurements and write JSON here. If a file is missing, the run has not happened.
        </p>
        {FILES.map((entry) => {
          const value = found[entry.file];
          const loaded = entry.file in found;
          return (
            <section key={entry.file} className="rounded-panel border border-line bg-white p-4">
              <h2 className="m-0 text-[18px] font-semibold">{entry.title}</h2>
              <p className="mt-1 font-mono text-[12px] text-faint">/notebooks/{entry.notebook} → /public/validation/{entry.file}</p>
              {!loaded && <p className="text-muted">Checking…</p>}
              {loaded && value == null && <p className="text-[15px]">Not yet run — see /notebooks/README.md</p>}
              {loaded && value != null && <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-panel p-3 font-mono text-[12px]">{JSON.stringify(value, null, 2)}</pre>}
            </section>
          );
        })}
      </main>
    </div>
  );
}
