"use client";

import { useEffect, useState } from "react";
import { STATUS_COLOR } from "@/lib/assumptions";
import type { ExposureStatus } from "@/lib/types";

export interface FloorOrderView {
  id: string;
  p: number;
  status: ExposureStatus;
}

interface Props {
  orders: FloorOrderView[];
  focusId?: string | null;
  onSelect?: (id: string) => void;
  attract?: boolean;
}

const ORDER_PALLETS: Record<string, string[]> = {
  "OEM-A": ["P1", "P2", "P3"],
  "OEM-B": ["P4", "P5"],
  "OEM-C": ["P6"],
  "OEM-D": ["P7"],
  "OEM-E": ["P8", "P9"],
};

function pointAlong(points: [number, number][], t: number): [number, number] {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    lengths.push(len);
    total += len;
  }
  let dist = (t % 1) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (dist <= lengths[i]) {
      const f = lengths[i] === 0 ? 0 : dist / lengths[i];
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * f, points[i][1] + (points[i + 1][1] - points[i][1]) * f];
    }
    dist -= lengths[i];
  }
  return points[points.length - 1];
}

function Pulse({ points, color, duration, delay }: { points: [number, number][]; color: string; duration: number; delay: number }) {
  const [t, setT] = useState(delay);
  useEffect(() => {
    let frame = 0;
    const start = performance.now() - delay * duration * 1000;
    const loop = (now: number) => {
      setT(((now - start) / 1000 / duration) % 1);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [delay, duration]);
  const [x, y] = pointAlong(points, t);
  return <circle cx={x} cy={y} r="4" fill={color} />;
}

function box(x: number, y: number, w: number, d: number, h: number) {
  const p = (dx: number, dy: number, dz: number): [number, number] => [
    250 + ((x + dx) - (y + dy)) * 26,
    78 + ((x + dx) + (y + dy)) * 13 - dz * 22,
  ];
  const a = p(0, 0, h);
  const b = p(w, 0, h);
  const c = p(w, d, h);
  const e = p(0, d, h);
  const a0 = p(0, 0, 0);
  const b0 = p(w, 0, 0);
  const c0 = p(w, d, 0);
  const e0 = p(0, d, 0);
  return { top: [a, b, c, e], left: [e, c, c0, e0], right: [b, c, c0, b0], label: p(w / 2, d / 2, h + 0.15) };
}

function poly(points: [number, number][]) {
  return points.map((p) => p.join(",")).join(" ");
}

function pathOf(points: [number, number][]) {
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]} ${p[1]}`).join(" ");
}

export function FloorSvg({ orders, focusId, onSelect }: Props) {
  const byId = Object.fromEntries(orders.map((o) => [o.id, o]));
  const color = (id: string) => STATUS_COLOR[byId[id]?.status ?? "undecided"];
  const a = color("OEM-A");
  const b = color("OEM-B");
  const c = color("OEM-C");
  const d = color("OEM-D");
  const e = color("OEM-E");

  const lot = box(0.2, 0.2, 1.15, 0.85, 0.85);
  const lot2 = box(-0.7, 1.15, 1.05, 0.75, 0.7);
  const m1 = box(2.1, 1.2, 1.35, 0.9, 1.05);
  const m2 = box(3.15, 2.15, 1.35, 0.9, 1.05);
  const m3 = box(4.2, 3.1, 1.45, 0.95, 1.15);
  const m4 = box(1.3, 3.3, 1.3, 0.85, 0.95);
  const m5 = box(2.35, 4.25, 1.3, 0.85, 0.95);
  const m6 = box(3.4, 5.2, 1.3, 0.85, 0.95);
  const cmm = box(6.15, 2.55, 0.7, 0.7, 1.35);
  const rework = box(1.15, 5.7, 1.15, 0.8, 0.55);
  const truck = box(8.3, 1.15, 1.7, 1.05, 0.95);
  const pallets = [
    { id: "P1", order: "OEM-A", box: box(7.55, 4.15, 0.72, 0.62, 0.48), label: [690, 300] as [number, number] },
    { id: "P4", order: "OEM-B", box: box(6.7, 5.05, 0.72, 0.62, 0.48), label: [640, 332] as [number, number] },
    { id: "P6", order: "OEM-C", box: box(5.85, 5.95, 0.72, 0.62, 0.48), label: [590, 364] as [number, number] },
    { id: "P7", order: "OEM-D", box: box(5.0, 6.85, 0.72, 0.62, 0.48), label: [540, 396] as [number, number] },
    { id: "P8", order: "OEM-E", box: box(4.15, 7.75, 0.72, 0.62, 0.48), label: [490, 428] as [number, number] },
  ];

  const pathA: [number, number][] = [lot.label, m3.label, [620, 250], pallets[0].box.label];
  const pathB: [number, number][] = [lot.label, m4.label, pallets[1].box.label];
  const pathC: [number, number][] = [m3.label, rework.label, pallets[2].box.label];
  const pathD: [number, number][] = [lot2.label, m1.label, pallets[3].box.label];
  const pathE: [number, number][] = [m5.label, pallets[4].box.label];

  function faces(shape: ReturnType<typeof box>, fillTop: string, fillLeft: string, fillRight: string, stroke: string, id?: string) {
    const focused = id && focusId === id;
    return (
      <g
        key={id ?? fillTop + shape.label.join()}
        onClick={id && onSelect ? () => onSelect(id) : undefined}
        onKeyDown={id && onSelect ? (event) => { if (event.key === "Enter") onSelect(id); } : undefined}
        role={id ? "button" : undefined}
        tabIndex={id ? 0 : undefined}
        aria-label={id ? `Inspect ${id}` : undefined}
        style={{ cursor: id ? "pointer" : undefined }}
      >
        <polygon points={poly(shape.left)} fill={fillLeft} stroke={stroke} strokeWidth={focused ? 2.4 : 1} />
        <polygon points={poly(shape.right)} fill={fillRight} stroke={stroke} strokeWidth={focused ? 2.4 : 1} />
        <polygon points={poly(shape.top)} fill={fillTop} stroke={stroke} strokeWidth={focused ? 2.4 : 1} />
      </g>
    );
  }

  return (
    <svg viewBox="0 0 860 480" width="100%" role="img" aria-label="Isometric factory floor. Exposure flows from steel lot SL-2291 through Line 1 tool T-14 toward the dispatch pallets.">
      <polygon points="300,36 760,292 470,452 10,196" fill="#F4F5F2" stroke="#D3D7DC" strokeWidth="1.5" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={`g${i}`} x1={40 + i * 28} y1={70 + i * 14} x2={430 + i * 22} y2={300 + i * 8} stroke="#E3E6E1" strokeWidth="1" />
      ))}
      <text x="150" y="300" fill="#7A818B" fontSize="10" fontFamily="IBM Plex Mono, monospace" textAnchor="middle">REWORK STATION</text>
      <path d={pathOf(pathA)} fill="none" stroke={a.stroke} strokeWidth="8" strokeLinecap="round" opacity="0.18" />
      <path d={pathOf(pathA)} fill="none" stroke={a.stroke} strokeWidth="2.6" strokeLinecap="round" />
      <path d={pathOf(pathB)} fill="none" stroke={b.stroke} strokeWidth="2.2" strokeLinecap="round" />
      <path d={pathOf(pathC)} fill="none" stroke={c.stroke} strokeWidth="2.2" strokeLinecap="round" strokeDasharray="6 5" />
      <path d={pathOf(pathD)} fill="none" stroke="#C3C8CF" strokeWidth="2" strokeLinecap="round" />
      <path d={pathOf(pathE)} fill="none" stroke={e.stroke} strokeWidth="2" strokeLinecap="round" strokeDasharray="6 5" />
      {faces(truck, "#FFF4EC", "#F6D3BD", "#FBE3D3", "#E8590C")}
      {faces(lot, "#FDE3E0", "#F2B3AC", "#F7C9C3", "#D92D20", "SL-2291")}
      {faces(lot2, "#FFFFFF", "#D5DAE1", "#E6E9EE", "#AEB5BF", "SL-2288")}
      {faces(m1, "#FFFFFF", "#D5DAE1", "#E6E9EE", "#AEB5BF", "M-1")}
      {faces(m2, "#FFFFFF", "#D5DAE1", "#E6E9EE", "#AEB5BF", "M-2")}
      {faces(m3, "#FDE3E0", "#D5DAE1", "#E6E9EE", "#D92D20", "M-3")}
      {faces(m4, "#FFFFFF", "#D5DAE1", "#E6E9EE", "#AEB5BF", "M-4")}
      {faces(m5, "#FFFFFF", "#D5DAE1", "#E6E9EE", "#AEB5BF", "M-5")}
      {faces(m6, "#FFFFFF", "#D5DAE1", "#E6E9EE", "#AEB5BF", "M-6")}
      {faces(cmm, "#FFFFFF", "#D5DAE1", "#E6E9EE", "#D92D20", "CMM")}
      {faces(rework, c.fill, c.left, c.right, c.stroke, "R-17")}
      {pallets.map((pallet) => {
        const tone = color(pallet.order);
        return faces(pallet.box, tone.fill, tone.left, tone.right, tone.stroke, pallet.id);
      })}
      <circle cx={cmm.label[0]} cy={cmm.label[1] - 18} r="5" fill="#D92D20">
        <animate attributeName="opacity" values="1;0.25;1" dur="1.2s" repeatCount="indefinite" />
      </circle>
      {byId["OEM-B"]?.status !== "clear" && <Pulse points={pathB} color={b.stroke} duration={3.6} delay={0} />}
      {byId["OEM-C"]?.status !== "clear" && <Pulse points={pathC} color={c.stroke} duration={3.4} delay={0.4} />}
      <Pulse points={pathA} color={a.stroke} duration={3} delay={0} />
      <Pulse points={pathA} color={a.stroke} duration={3} delay={0.5} />
      <Label x={lot.label[0]} y={lot.label[1] - 8} color="#B42318">SL-2291</Label>
      <Label x={lot2.label[0]} y={lot2.label[1] - 8}>SL-2288</Label>
      <Label x={m3.label[0]} y={m3.label[1] - 6} color="#B42318">L1 · M-3 · T-14</Label>
      <Label x={m1.label[0]} y={m1.label[1] - 6}>L1 · M-1</Label>
      <Label x={m2.label[0]} y={m2.label[1] - 6}>L1 · M-2</Label>
      <Label x={m4.label[0]} y={m4.label[1] - 6}>L2 · M-4</Label>
      <Label x={m5.label[0]} y={m5.label[1] - 6}>L2 · M-5</Label>
      <Label x={m6.label[0]} y={m6.label[1] - 6}>L2 · T-22</Label>
      <Label x={rework.label[0]} y={rework.label[1] - 4} color={c.text}>R-17 · source?</Label>
      <Label x={cmm.label[0] + 46} y={cmm.label[1] - 10} color="#B42318" anchor="start">CMM · DEFECT</Label>
      <Label x={truck.label[0]} y={truck.label[1] - 8} color="#B4470A">TRUCK → OEM-A</Label>
      {pallets.map((pallet) => {
        const tone = color(pallet.order);
        const order = byId[pallet.order];
        return (
          <Label key={pallet.id} x={pallet.label[0]} y={pallet.label[1]} color={tone.text} weight="600">
            {`${pallet.order} ${order ? order.p.toFixed(2) : ""}`}
          </Label>
        );
      })}
    </svg>
  );
}

function Label({ x, y, color = "#4A505B", children, anchor = "middle", weight = "500" }: { x: number; y: number; color?: string; children: string; anchor?: "middle" | "start"; weight?: string }) {
  return (
    <text x={x} y={y} fill={color} fontSize="11.5" fontWeight={weight} textAnchor={anchor} fontFamily="IBM Plex Mono, monospace" stroke="#fff" strokeWidth="3.5" style={{ paintOrder: "stroke" }}>
      {children}
    </text>
  );
}
