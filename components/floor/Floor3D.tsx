"use client";

import { Html, Line, OrthographicCamera } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group, Mesh } from "three";
import { STATUS_COLOR } from "@/lib/assumptions";
import type { ExposureStatus } from "@/lib/types";
import type { FloorOrderView } from "./FloorSvg";

interface Props {
  orders: FloorOrderView[];
  focusId?: string | null;
  onSelect?: (id: string) => void;
  attract?: boolean;
}

const PALLET_ORDER: Record<string, string> = { P1: "OEM-A", P2: "OEM-A", P3: "OEM-A", P4: "OEM-B", P5: "OEM-B", P6: "OEM-C", P7: "OEM-D", P8: "OEM-E", P9: "OEM-E" };
/** Screen-right is (1, 0, -1) for the isometric camera, so pallets step along it. */
const PALLET_POS: Record<"P1" | "P4" | "P6" | "P7" | "P8", [number, number, number]> = {
  P1: [8.2, 0.28, -4.2],
  P4: [5.4, 0.28, -1.0],
  P6: [2.6, 0.28, 2.2],
  P7: [-0.2, 0.28, 5.4],
  P8: [-3.0, 0.28, 8.6],
};

function statusColor(status: ExposureStatus) {
  return STATUS_COLOR[status].stroke;
}

function Block({
  position,
  size,
  color,
  emissive,
  label,
  id,
  focused,
  onSelect,
}: {
  position: [number, number, number];
  size: [number, number, number];
  color: string;
  emissive?: string;
  label: string;
  id?: string;
  focused?: boolean;
  onSelect?: (id: string) => void;
}) {
  return (
    <group position={position}>
      <mesh
        castShadow
        onClick={(event) => {
          event.stopPropagation();
          if (id && onSelect) onSelect(id);
        }}
      >
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} emissive={emissive ?? "#000"} emissiveIntensity={focused ? 0.85 : emissive ? 0.35 : 0} />
      </mesh>
      <Html center position={[0, size[1] / 2 + 0.45, 0]} style={{ pointerEvents: "none" }} zIndexRange={[10, 0]}>
        <div className="whitespace-nowrap rounded bg-white/90 px-1 font-mono text-[11px] text-ink shadow-sm">{label}</div>
      </Html>
    </group>
  );
}

function Pulses({ points, color }: { points: [number, number, number][]; color: string }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh || points.length < 2) return;
    const t = (clock.getElapsedTime() * 0.18) % 1;
    const scaled = t * (points.length - 1);
    const i = Math.floor(scaled);
    const f = scaled - i;
    const a = points[Math.min(i, points.length - 1)];
    const b = points[Math.min(i + 1, points.length - 1)];
    mesh.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
  });
  return (
    <mesh ref={ref} position={points[0]}>
      <sphereGeometry args={[0.12, 12, 12]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
    </mesh>
  );
}

function Scene({ orders, focusId, onSelect, attract }: Props) {
  const group = useRef<Group>(null);
  const byOrder = useMemo(() => Object.fromEntries(orders.map((o) => [o.id, o])), [orders]);
  const focusPos = useMemo(() => {
    const table: Record<string, [number, number, number]> = {
      P1: [5.6, 0, -1.1], P6: [3.2, 0, 2.4], "M-3": [1.6, 0, -0.6], "SL-2291": [-3.2, 0, -2.4], P4: [4.5, 0, 0.7],
    };
    return focusId ? table[focusId] ?? null : null;
  }, [focusId]);

  const look = useRef({ x: 1, y: 0, z: 1 });
  useFrame(({ clock, camera }) => {
    if (group.current && attract && !focusId) group.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.15) * 0.18;
    const home: [number, number, number] = [28, 24, 28];
    const aim = focusPos ?? ([1.5, 0, 1.5] as [number, number, number]);
    const camTarget = focusPos
      ? ([focusPos[0] * 0.35 + 18, 16, focusPos[2] * 0.35 + 18] as [number, number, number])
      : home;
    camera.position.x += (camTarget[0] - camera.position.x) * 0.06;
    camera.position.y += (camTarget[1] - camera.position.y) * 0.06;
    camera.position.z += (camTarget[2] - camera.position.z) * 0.06;
    look.current.x += (aim[0] - look.current.x) * 0.08;
    look.current.y += (aim[1] - look.current.y) * 0.08;
    look.current.z += (aim[2] - look.current.z) * 0.08;
    camera.lookAt(look.current.x, look.current.y, look.current.z);
  });

  const tone = (orderId: string) => statusColor(byOrder[orderId]?.status ?? "undecided");
  const label = (orderId: string, pallet: string) => {
    const order = byOrder[orderId];
    return order ? orderId : pallet;
  };

  return (
    <group ref={group}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2, -0.05, 2]}>
        <planeGeometry args={[28, 24]} />
        <meshStandardMaterial color="#F4F5F2" />
      </mesh>
      <Block position={[-4.6, 0.45, -3.2]} size={[1.4, 0.9, 1.1]} color="#FDE3E0" emissive="#D92D20" label="SL-2291" id="SL-2291" focused={focusId === "SL-2291"} onSelect={onSelect} />
      <Block position={[-6.4, 0.4, -0.6]} size={[1.2, 0.8, 1]} color="#E6E9EE" label="SL-2288" />
      <Block position={[-2.2, 0.55, -2.4]} size={[1.3, 1.1, 0.9]} color="#E6E9EE" label="M-1" id="M-1" onSelect={onSelect} />
      <Block position={[0.2, 0.55, -1.6]} size={[1.3, 1.1, 0.9]} color="#E6E9EE" label="M-2" />
      <Block position={[2.6, 0.6, -0.6]} size={[1.4, 1.2, 1]} color="#FDE3E0" emissive="#D92D20" label="M-3 · T-14" id="M-3" focused={focusId === "M-3"} onSelect={onSelect} />
      <Block position={[-2.8, 0.5, 1.4]} size={[1.2, 1, 0.9]} color="#E6E9EE" label="M-4" id="M-4" onSelect={onSelect} />
      <Block position={[-0.4, 0.5, 2.4]} size={[1.2, 1, 0.9]} color="#E6E9EE" label="M-5" />
      <Block position={[2.0, 0.5, 3.4]} size={[1.2, 1, 0.9]} color="#E6E9EE" label="M-6" />
      <Block position={[6.6, 0.7, -4.6]} size={[0.7, 1.4, 0.7]} color="#FFFFFF" emissive="#D92D20" label="CMM" id="CMM" focused={focusId === "CMM"} onSelect={onSelect} />
      <Block position={[-3.4, 0.35, 3.2]} size={[1.1, 0.7, 0.8]} color={tone("OEM-C")} label="R-17" id="R-17" onSelect={onSelect} />
      <Block position={[9.2, 0.55, -6.4]} size={[1.8, 1.1, 1.1]} color="#F6D3BD" label="Truck" />
      {(["P1", "P4", "P6", "P7", "P8"] as const).map((id) => {
        const orderId = PALLET_ORDER[id];
        return (
          <Block
            key={id}
            position={PALLET_POS[id]}
            size={[0.95, 0.5, 0.8]}
            color={tone(orderId)}
            emissive={tone(orderId)}
            label={label(orderId, id)}
            id={id}
            focused={focusId === id}
            onSelect={onSelect}
          />
        );
      })}
      <Line points={[[-4.6, 0.12, -3.2], [2.6, 0.12, -0.6], PALLET_POS.P1]} color={tone("OEM-A")} lineWidth={2} />
      <Line points={[[-4.6, 0.12, -3.2], [-2.8, 0.12, 1.4], PALLET_POS.P4]} color={tone("OEM-B")} lineWidth={2} />
      <Line points={[[2.6, 0.12, -0.6], [-3.4, 0.12, 3.2], PALLET_POS.P6]} color={tone("OEM-C")} lineWidth={2} dashed={byOrder["OEM-C"]?.status !== "clear"} />
      <Pulses points={[[-4.6, 0.55, -3.2], [2.6, 0.6, -0.6], [PALLET_POS.P1[0], 0.5, PALLET_POS.P1[2]]]} color={tone("OEM-A")} />
      {byOrder["OEM-B"]?.status !== "clear" && <Pulses points={[[-4.6, 0.55, -3.2], [-2.8, 0.55, 1.4], [PALLET_POS.P4[0], 0.5, PALLET_POS.P4[2]]]} color={tone("OEM-B")} />}
      {byOrder["OEM-C"]?.status !== "clear" && <Pulses points={[[2.6, 0.55, -0.6], [-3.4, 0.4, 3.2], [PALLET_POS.P6[0], 0.45, PALLET_POS.P6[2]]]} color={tone("OEM-C")} />}
    </group>
  );
}

export default function Floor3D(props: Props) {
  return (
    <Canvas orthographic gl={{ antialias: true }} style={{ width: "100%", height: "100%" }}>
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[8, 14, 6]} intensity={1.1} />
      <OrthographicCamera makeDefault position={[28, 24, 28]} zoom={18} near={-120} far={280} />
      <Scene {...props} />
    </Canvas>
  );
}
