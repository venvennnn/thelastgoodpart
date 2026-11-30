"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { FloorSvg, type FloorOrderView } from "./FloorSvg";

const Floor3D = dynamic(() => import("./Floor3D"), { ssr: false });

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function FloorStage({
  orders,
  focusId,
  onSelect,
  attract = false,
}: {
  orders: FloorOrderView[];
  focusId?: string | null;
  onSelect?: (id: string) => void;
  attract?: boolean;
}) {
  const [mode, setMode] = useState<"svg" | "webgl">("svg");
  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 767px)").matches;
    setMode(!narrow && webglAvailable() ? "webgl" : "svg");
  }, []);

  return (
    <div className="relative min-h-[320px] overflow-hidden rounded-panel border border-line bg-white p-3.5">
      <div className="h-[420px] sm:h-[520px]">
        {mode === "webgl" ? (
          <Floor3D orders={orders} focusId={focusId} onSelect={onSelect} attract={attract} />
        ) : (
          <FloorSvg orders={orders} focusId={focusId} onSelect={onSelect} attract={attract} />
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
        <Legend swatch="#D92D20" label="Exposed · hold" />
        <Legend swatch="#D98E04" label="Undecided" />
        <Legend swatch="#1D6FD1" label="Clear to ship" />
        <span className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-[#D98E04]" />Missing record</span>
        <span className="font-mono text-[11px] text-faint">Demo scenario · simulated plant. {mode === "svg" ? "Flat floor — WebGL is off or the screen is narrow." : "Isometric floor."}</span>
      </div>
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-2.5 w-2.5 rounded-[2px]" style={{ background: swatch }} />
      {label}
    </span>
  );
}
