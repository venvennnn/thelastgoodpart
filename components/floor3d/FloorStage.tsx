"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FloorSvg, type FloorOrderView } from "@/components/floor/FloorSvg";
import type { Plant } from "@/lib/types";
import type { FloorCanvasHandle } from "./FloorCanvas";
import { buildFloorMap } from "./layout";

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
  plant,
  countdown,
  focusId,
  onSelect,
  attract = false,
}: {
  orders: FloorOrderView[];
  plant?: Plant;
  countdown?: string;
  focusId?: string | null;
  onSelect?: (id: string) => void;
  attract?: boolean;
}) {
  const ref = useRef<FloorCanvasHandle>(null);
  const [CanvasImpl, setCanvasImpl] = useState<typeof import("./FloorCanvas").FloorCanvas | null>(null);
  const [mode, setMode] = useState<"pending" | "svg" | "webgl">("pending");
  const signature = orders.map((order) => `${order.id}:${order.status}:${order.p.toFixed(4)}`).join("|");
  const map = useMemo(() => (plant ? buildFloorMap(plant, orders) : null), [plant, signature]);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 767px)").matches;
    setMode(!narrow && webglAvailable() && Boolean(plant) ? "webgl" : "svg");
  }, [plant]);

  useEffect(() => {
    if (mode !== "webgl") return;
    let cancel = false;
    import("./FloorCanvas").then((mod) => {
      if (!cancel) setCanvasImpl(() => mod.FloorCanvas);
    });
    return () => {
      cancel = true;
    };
  }, [mode]);

  useEffect(() => {
    if (focusId) ref.current?.flyTo(focusId);
  }, [focusId, CanvasImpl]);

  const show3d = mode === "webgl" && map && CanvasImpl;

  return (
    <div
      data-floor-mode={mode}
      className="relative min-h-[320px] overflow-hidden rounded-panel border border-line bg-white p-3.5 outline-none"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "q" || event.key === "Q") {
          event.preventDefault();
          ref.current?.turn(-1);
        }
        if (event.key === "e" || event.key === "E") {
          event.preventDefault();
          ref.current?.turn(1);
        }
      }}
    >
      <div className="relative h-[420px] sm:h-[520px]">
        {show3d ? (
          <CanvasImpl ref={ref} map={map} countdown={countdown} focusId={focusId} onSelect={onSelect} attract={attract} />
        ) : mode === "svg" ? (
          <FloorSvg orders={orders} focusId={focusId} onSelect={onSelect} attract={attract} />
        ) : (
          <div className="flex h-full items-center justify-center text-[13px] text-muted">Loading the floor.</div>
        )}
        {map?.stations.filter((station) => station.kind === "pallet").map((station) => (
          <button key={station.id} type="button" data-select-pallet={station.id} className="sr-only" onClick={() => onSelect?.(station.id)}>
            Select pallet {station.id}
          </button>
        ))}
        {show3d && (
          <button
            type="button"
            aria-label="Reset view"
            className="absolute right-2 top-2 z-10 min-h-11 rounded-full border border-line bg-white px-3 text-[13px] font-semibold text-ink"
            onClick={() => ref.current?.resetView()}
          >
            Reset view
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
        <Legend swatch="#D92D20" label="Exposed · hold" />
        <Legend swatch="#D98E04" label="Undecided" />
        <Legend swatch="#1D6FD1" label="Clear to ship" />
        <span className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-[#D98E04]" />Missing record</span>
        <span className="font-mono text-[11px] text-faint">
          Demo scenario · simulated plant. {show3d ? "Isometric floor. Drag to pan, scroll to zoom, Q and E turn." : "Flat floor — WebGL is off or the screen is narrow."}
        </span>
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
