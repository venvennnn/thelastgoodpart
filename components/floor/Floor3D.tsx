"use client";

import { Billboard, ContactShadows, Line, MapControls, OrthographicCamera, Text } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh, MeshStandardMaterial } from "three";
import type { ExposureStatus } from "@/lib/types";
import type { FloorOrderView } from "./FloorSvg";

interface Props {
  orders: FloorOrderView[];
  focusId?: string | null;
  onSelect?: (id: string) => void;
  attract?: boolean;
}

const PALLET_ORDER: Record<string, string> = {
  P1: "OEM-A",
  P4: "OEM-B",
  P6: "OEM-C",
  P7: "OEM-D",
  P8: "OEM-E",
};

/** col runs to screen-right, row runs toward the camera. Centered on the origin. */
function at(col: number, row: number, y = 0): [number, number, number] {
  const s = 1.72;
  const x = (col + row) * 0.7071 * s - 6.4;
  const z = (-col + row) * 0.7071 * s + 0.4;
  return [x, y, z];
}

const SPOT = {
  lot: at(0.2, 0.35),
  lot2: at(0.2, 1.45),
  m1: at(2.05, 0.25),
  m2: at(3.25, 0.25),
  m3: at(4.5, 0.25),
  m4: at(2.05, 1.95),
  m5: at(3.25, 1.95),
  m6: at(4.5, 1.95),
  cmm: at(5.75, 0.7),
  rework: at(0.85, 2.85),
  truck: at(6.7, 1.55),
  p1: at(5.85, 2.35),
  p4: at(4.7, 3.35),
  p6: at(3.35, 4.15),
  p7: at(2.15, 5.05),
  p8: at(0.95, 5.9),
};

function lift(p: [number, number, number], y: number): [number, number, number] {
  return [p[0], y, p[2]];
}

function toneOf(status: ExposureStatus) {
  if (status === "hold") return { top: "#FDE3E0", side: "#F2B3AC", edge: "#E39A92", glow: "#D92D20", ink: "#B42318" };
  if (status === "clear") return { top: "#DCEBFB", side: "#B7D4F4", edge: "#8EBAE8", glow: "#1D6FD1", ink: "#1D5FA0" };
  return { top: "#FFF1D1", side: "#F4D7A4", edge: "#E6C07A", glow: "#D98E04", ink: "#8A5A00" };
}

function IsoBox({
  position,
  size,
  top,
  side,
  edge,
  glow,
  glowAmount = 0,
  id,
  focused,
  onSelect,
}: {
  position: [number, number, number];
  size: [number, number, number];
  top: string;
  side: string;
  edge: string;
  glow?: string;
  glowAmount?: number;
  id?: string;
  focused?: boolean;
  onSelect?: (id: string) => void;
}) {
  const y = position[1] + size[1] / 2;
  return (
    <mesh
      position={[position[0], y, position[2]]}
      castShadow
      receiveShadow
      onClick={(event) => {
        event.stopPropagation();
        if (id && onSelect) onSelect(id);
      }}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial attach="material-0" color={edge} roughness={0.72} />
      <meshStandardMaterial attach="material-1" color={side} roughness={0.78} />
      <meshStandardMaterial attach="material-2" color={top} emissive={glow ?? "#000000"} emissiveIntensity={focused ? 0.7 : glowAmount} roughness={0.62} />
      <meshStandardMaterial attach="material-3" color="#C5C9C2" roughness={1} />
      <meshStandardMaterial attach="material-4" color={side} roughness={0.78} />
      <meshStandardMaterial attach="material-5" color={edge} roughness={0.72} />
    </mesh>
  );
}

function Tag({ position, children, color = "#16181D" }: { position: [number, number, number]; children: string; color?: string }) {
  return (
    <Billboard position={position}>
      <Text fontSize={0.28} color={color} anchorX="center" anchorY="middle" outlineWidth={0.02} outlineColor="#ffffff" fontWeight={600}>
        {children}
      </Text>
    </Billboard>
  );
}

function Beacon({ position }: { position: [number, number, number] }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const material = ref.current?.material as MeshStandardMaterial | undefined;
    if (material) material.emissiveIntensity = 0.35 + Math.abs(Math.sin(clock.elapsedTime * 3.4)) * 1.6;
  });
  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[0.16, 20, 20]} />
      <meshStandardMaterial color="#D92D20" emissive="#D92D20" emissiveIntensity={1.2} />
    </mesh>
  );
}

function Route({ points, color, dashed, width = 5 }: { points: [number, number, number][]; color: string; dashed?: boolean; width?: number }) {
  return (
    <Line
      points={points}
      color={color}
      lineWidth={width}
      dashed={dashed}
      dashSize={0.28}
      gapSize={0.16}
    />
  );
}

function Pulses({ points, color }: { points: [number, number, number][]; color: string }) {
  const a = useRef<Mesh>(null);
  const b = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const place = (mesh: Mesh | null, phase: number) => {
      if (!mesh || points.length < 2) return;
      const t = (clock.elapsedTime * 0.16 + phase) % 1;
      const scaled = t * (points.length - 1);
      const i = Math.min(points.length - 2, Math.floor(scaled));
      const f = scaled - i;
      const p = points[i];
      const q = points[i + 1];
      mesh.position.set(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f);
    };
    place(a.current, 0);
    place(b.current, 0.45);
  });
  return (
    <group>
      <mesh ref={a} position={points[0]}>
        <sphereGeometry args={[0.13, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} />
      </mesh>
      <mesh ref={b} position={points[0]}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

function FloorGrid() {
  const half = 7.2;
  const lines: [number, number, number][][] = [];
  for (let i = -6; i <= 6; i += 1.2) {
    lines.push([[i, 0.02, -half], [i, 0.02, half]]);
    lines.push([[-half, 0.02, i], [half, 0.02, i]]);
  }
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[half * 2 + 0.4, half * 2 + 0.4]} />
        <meshStandardMaterial color="#D3D7DC" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[half * 2, half * 2]} />
        <meshStandardMaterial color="#F4F5F2" roughness={1} />
      </mesh>
      {lines.map((points, i) => (
        <Line key={i} points={points} color="#E3E6E1" lineWidth={1} />
      ))}
    </group>
  );
}

function Scene({ orders, focusId, onSelect, attract }: Props) {
  const group = useRef<Group>(null);
  const byOrder = Object.fromEntries(orders.map((order) => [order.id, order]));
  const status = (id: string): ExposureStatus => byOrder[id]?.status ?? "undecided";
  const paint = (id: string) => toneOf(status(id));
  const score = (id: string) => {
    const order = byOrder[id];
    return order ? `${id} ${order.p.toFixed(2)}` : id;
  };

  const focus = focusId
    ? (
        {
          P1: SPOT.p1,
          P4: SPOT.p4,
          P6: SPOT.p6,
          P7: SPOT.p7,
          P8: SPOT.p8,
          "M-3": SPOT.m3,
          "SL-2291": SPOT.lot,
          CMM: SPOT.cmm,
          "R-17": SPOT.rework,
        } as Record<string, [number, number, number]>
      )[focusId] ?? null
    : null;

  const look = useRef({ x: 0, y: 0.4, z: 0 });
  useFrame(({ clock, camera }) => {
    if (group.current) {
      const sway = attract && !focus ? Math.sin(clock.elapsedTime * 0.18) * 0.08 : 0;
      group.current.rotation.y += (sway - group.current.rotation.y) * 0.04;
    }
    if (!attract && !focus) return;
    const aim = focus ?? ([-0.35, 0.25, 0.15] as [number, number, number]);
    const home: [number, number, number] = focus
      ? [aim[0] + 11, 10, aim[2] + 11]
      : [12.2, 10.6, 12.2];
    camera.position.x += (home[0] - camera.position.x) * 0.06;
    camera.position.y += (home[1] - camera.position.y) * 0.06;
    camera.position.z += (home[2] - camera.position.z) * 0.06;
    const ortho = camera as { zoom: number; updateProjectionMatrix: () => void };
    const targetZoom = focus ? 68 : attract ? 40 : 50;
    if (Math.abs(ortho.zoom - targetZoom) > 0.2) {
      ortho.zoom += (targetZoom - ortho.zoom) * 0.08;
      ortho.updateProjectionMatrix();
    }
    look.current.x += (aim[0] - look.current.x) * 0.08;
    look.current.y += (aim[1] - look.current.y) * 0.08;
    look.current.z += (aim[2] - look.current.z) * 0.08;
    camera.lookAt(look.current.x, look.current.y, look.current.z);
  });

  const pathA: [number, number, number][] = [lift(SPOT.lot, 0.08), lift(SPOT.m3, 0.08), lift(SPOT.p1, 0.08)];
  const pathB: [number, number, number][] = [lift(SPOT.lot, 0.08), lift(SPOT.m4, 0.08), lift(SPOT.p4, 0.08)];
  const pathC: [number, number, number][] = [lift(SPOT.m3, 0.08), lift(SPOT.rework, 0.08), lift(SPOT.p6, 0.08)];
  const pathD: [number, number, number][] = [lift(SPOT.lot2, 0.08), lift(SPOT.m1, 0.08), lift(SPOT.p7, 0.08)];
  const pathE: [number, number, number][] = [lift(SPOT.m5, 0.08), lift(SPOT.p8, 0.08)];
  const a = paint("OEM-A");
  const b = paint("OEM-B");
  const c = paint("OEM-C");
  const e = paint("OEM-E");

  return (
    <group ref={group}>
      <FloorGrid />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.28} scale={22} blur={2.4} far={3.2} color="#8E948C" />

      <IsoBox position={SPOT.lot} size={[1.45, 0.85, 1.15]} top="#FDE3E0" side="#F2B3AC" edge="#E39A92" glow="#D92D20" glowAmount={0.28} id="SL-2291" focused={focusId === "SL-2291"} onSelect={onSelect} />
      <IsoBox position={SPOT.lot2} size={[1.25, 0.7, 1.05]} top="#FFFFFF" side="#D5DAE1" edge="#C5CBD3" />
      <Tag position={[SPOT.lot[0] + 0.15, 1.2, SPOT.lot[2] - 0.85]} color="#B42318">SL-2291</Tag>
      <Tag position={[SPOT.lot2[0] + 0.15, 1.05, SPOT.lot2[2] - 0.75]} color="#5B616B">SL-2288</Tag>

      <IsoBox position={SPOT.m1} size={[1.35, 0.95, 1.05]} top="#F7F8F6" side="#D5DAE1" edge="#C3C8D0" id="M-1" onSelect={onSelect} />
      <IsoBox position={SPOT.m2} size={[1.35, 0.95, 1.05]} top="#F7F8F6" side="#D5DAE1" edge="#C3C8D0" />
      <IsoBox position={SPOT.m3} size={[1.5, 1.15, 1.15]} top="#FDE3E0" side="#E7B7B0" edge="#D9928A" glow="#D92D20" glowAmount={0.35} id="M-3" focused={focusId === "M-3"} onSelect={onSelect} />
      <IsoBox position={lift(SPOT.m3, 1.15)} size={[0.55, 0.28, 0.55]} top="#D92D20" side="#E7B7B0" edge="#B42318" glow="#D92D20" glowAmount={0.5} />
      <Tag position={lift(SPOT.m1, 1.25)} color="#5B616B">M-1</Tag>
      <Tag position={lift(SPOT.m2, 1.25)} color="#5B616B">M-2</Tag>
      <Tag position={lift(SPOT.m3, 1.7)} color="#B42318">M-3 · T-14</Tag>

      <IsoBox position={SPOT.m4} size={[1.3, 0.9, 1.0]} top="#F7F8F6" side="#D5DAE1" edge="#C3C8D0" id="M-4" onSelect={onSelect} />
      <IsoBox position={SPOT.m5} size={[1.3, 0.9, 1.0]} top="#F7F8F6" side="#D5DAE1" edge="#C3C8D0" />
      <IsoBox position={SPOT.m6} size={[1.3, 0.9, 1.0]} top="#F7F8F6" side="#D5DAE1" edge="#C3C8D0" />
      <Tag position={lift(SPOT.m4, 1.2)} color="#5B616B">M-4</Tag>
      <Tag position={lift(SPOT.m5, 1.2)} color="#5B616B">M-5</Tag>
      <Tag position={lift(SPOT.m6, 1.2)} color="#5B616B">M-6</Tag>

      <IsoBox position={SPOT.cmm} size={[0.7, 1.45, 0.7]} top="#FFFFFF" side="#E6E9EE" edge="#D92D20" glow="#D92D20" glowAmount={0.15} id="CMM" focused={focusId === "CMM"} onSelect={onSelect} />
      <Beacon position={lift(SPOT.cmm, 1.62)} />
      <Tag position={lift(SPOT.cmm, 2.05)} color="#B42318">CMM</Tag>

      <IsoBox position={SPOT.rework} size={[1.25, 0.55, 0.95]} top={c.top} side={c.side} edge={c.edge} glow={c.glow} glowAmount={status("OEM-C") === "clear" ? 0.05 : 0.25} id="R-17" focused={focusId === "R-17"} onSelect={onSelect} />
      <Tag position={lift(SPOT.rework, 0.9)} color={c.ink}>R-17</Tag>

      <IsoBox position={SPOT.truck} size={[1.9, 0.85, 1.15]} top="#FFF4EC" side="#F6D3BD" edge="#E8B48A" />
      <IsoBox position={[SPOT.truck[0] + 0.15, 0.85, SPOT.truck[2] - 0.05]} size={[0.7, 0.55, 0.85]} top="#FFF4EC" side="#F3C7A8" edge="#E8590C" />
      <Tag position={lift(SPOT.truck, 1.65)} color="#B4470A">Truck</Tag>

      {(["p1", "p4", "p6", "p7", "p8"] as const).map((key, index) => {
        const id = key.toUpperCase();
        const orderId = PALLET_ORDER[id];
        const color = paint(orderId);
        const hot = status(orderId) !== "clear";
        const base = SPOT[key];
        const side = index % 2 === 0 ? 0.72 : -0.15;
        return (
          <group key={id}>
            <IsoBox
              position={base}
              size={[0.95, 0.42, 0.78]}
              top={color.top}
              side={color.side}
              edge={color.edge}
              glow={color.glow}
              glowAmount={hot ? 0.45 : 0.08}
              id={id}
              focused={focusId === id}
              onSelect={onSelect}
            />
            <Tag position={[base[0] + side, index % 2 === 0 ? 0.95 : 0.55, base[2] - side * 0.35]} color={color.ink}>{score(orderId)}</Tag>
          </group>
        );
      })}

      <Route points={pathA} color={a.glow} width={6} />
      <Route points={pathB} color={b.glow} width={4} />
      <Route points={pathC} color={c.glow} dashed={status("OEM-C") !== "clear"} width={4} />
      <Route points={pathD} color="#C3C8CF" width={3} />
      <Route points={pathE} color={e.glow} dashed width={3} />
      <MapControls
        makeDefault
        enableRotate={false}
        enabled={!attract && !focus}
        minZoom={32}
        maxZoom={84}
        target={[-0.35, 0.2, 0.15]}
        onChange={(event) => {
          if (!event) return;
          const controls = event.target as unknown as { target: { x: number; y: number; z: number } };
          controls.target.x = Math.min(5, Math.max(-5, controls.target.x));
          controls.target.z = Math.min(5, Math.max(-5, controls.target.z));
          controls.target.y = 0.2;
        }}
      />
      <Pulses points={pathA} color={a.glow} />
      {status("OEM-B") !== "clear" && <Pulses points={pathB} color={b.glow} />}
      {status("OEM-C") !== "clear" && <Pulses points={pathC} color={c.glow} />}
    </group>
  );
}

export default function Floor3D(props: Props) {
  return (
    <Canvas orthographic shadows dpr={[1, 1.75]} gl={{ antialias: true }} style={{ width: "100%", height: "100%", background: "#ffffff" }}>
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={0.72} />
      <directionalLight position={[10, 16, 8]} intensity={1.25} castShadow shadow-mapSize={[1024, 1024]} />
      <OrthographicCamera makeDefault position={[12.2, 10.6, 12.2]} zoom={props.attract ? 40 : 50} near={-40} far={80} />
      <Scene {...props} />
    </Canvas>
  );
}
