"use client";

import { Billboard, ContactShadows, Edges, Instance, Instances, Line, MapControls, OrthographicCamera, Text } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import type { Mesh, MeshStandardMaterial, OrthographicCamera as Ortho, Vector3 } from "three";
import type { FloorMap, Station } from "./types";

export const ISO_POLAR = Math.acos(1 / Math.sqrt(3));
export const HOME_AZIMUTH = Math.PI / 4;
const DEFAULT_RADIUS = 30;
const FLY_MS = 600;
const SNAP_MS = 280;

const PALLET_COLOR: Record<string, string> = {
  hold: "#D92D20",
  undecided: "#D98E04",
  clear: "#1D6FD1",
  neutral: "#C5CCD6",
  alert: "#D92D20",
};

const PATH_COLOR = { documented: "#D92D20", partial: "#D98E04", missing: "#D98E04" } as const;

export interface FloorCanvasHandle {
  flyTo: (id: string) => void;
  resetView: () => void;
  turn: (direction: -1 | 1) => void;
}

interface Props {
  map: FloorMap;
  countdown?: string;
  focusId?: string | null;
  onSelect?: (id: string) => void;
  attract?: boolean;
}

type Controls = {
  target: Vector3;
  update: () => void;
};

function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

function pose(camera: { position: Vector3 }, target: Vector3, azimuth: number, radius: number) {
  camera.position.set(
    target.x + radius * Math.sin(ISO_POLAR) * Math.sin(azimuth),
    target.y + radius * Math.cos(ISO_POLAR),
    target.z + radius * Math.sin(ISO_POLAR) * Math.cos(azimuth),
  );
}

function azimuthOf(camera: { position: Vector3 }, target: Vector3): number {
  return Math.atan2(camera.position.x - target.x, camera.position.z - target.z);
}

function radiusOf(camera: { position: Vector3 }, target: Vector3): number {
  return Math.max(8, camera.position.distanceTo(target));
}

/** Orthographic zoom that fits the map at the locked isometric angle. The frustum is in pixels. */
function fitZoom(width: number, height: number, map: FloorMap): number {
  const { minX, maxX, minZ, maxZ } = map.bounds;
  const corners: [number, number][] = [
    [minX, minZ],
    [minX, maxZ],
    [maxX, minZ],
    [maxX, maxZ],
  ];
  let minS = Infinity;
  let maxS = -Infinity;
  let minT = Infinity;
  let maxT = -Infinity;
  for (const [x, z] of corners) {
    const s = (x - z) / Math.SQRT2;
    const t = (-x - z) / Math.sqrt(6);
    minS = Math.min(minS, s);
    maxS = Math.max(maxS, s);
    minT = Math.min(minT, t);
    maxT = Math.max(maxT, t);
  }
  const spanX = Math.max(1, maxS - minS);
  const spanY = Math.max(1, maxT - minT);
  const zoom = Math.min(width / spanX, height / spanY) * 0.9;
  return Math.min(72, Math.max(8, zoom));
}

function Rig({
  map,
  attract,
  api,
}: {
  map: FloorMap;
  attract?: boolean;
  api: MutableRefObject<FloorCanvasHandle | null>;
}) {
  const controls = useRef<Controls & { minZoom: number; maxZoom: number }>(null);
  const { camera, gl, size } = useThree();
  const attractOn = useRef(Boolean(attract));
  const homeZoom = useRef(28);
  const fitted = useRef(false);
  const fly = useRef<{ start: number; fromPos: Vector3; toPos: Vector3; fromTarget: Vector3; toTarget: Vector3 } | null>(null);
  const snap = useRef<{ start: number; from: number; to: number } | null>(null);

  const frameHome = () => {
    const rig = controls.current;
    if (!rig || size.width < 10 || size.height < 10) return;
    const zoom = fitZoom(size.width, size.height, map);
    homeZoom.current = zoom;
    rig.minZoom = Math.max(8, zoom * 0.7);
    rig.maxZoom = Math.min(80, Math.max(zoom * 2.6, zoom + 8));
    rig.target.set(0, 0, 0);
    pose(camera, rig.target, HOME_AZIMUTH, DEFAULT_RADIUS);
    const ortho = camera as Ortho;
    ortho.zoom = zoom;
    ortho.updateProjectionMatrix();
    fly.current = null;
    snap.current = null;
    rig.update();
  };

  const moveTo = (id: string) => {
    const station = map.stations.find((item) => item.id === id);
    const rig = controls.current;
    if (!station || !rig) return;
    const fromTarget = rig.target.clone();
    const toTarget = fromTarget.clone();
    toTarget.set(station.x, 0, station.z);
    const delta = toTarget.clone().sub(fromTarget);
    fly.current = {
      start: performance.now(),
      fromTarget,
      toTarget,
      fromPos: camera.position.clone(),
      toPos: camera.position.clone().add(delta),
    };
    snap.current = null;
    attractOn.current = false;
  };

  useEffect(() => {
    const handle: FloorCanvasHandle = {
      flyTo: moveTo,
      resetView: () => {
        const rig = controls.current;
        if (!rig) return;
        const target = rig.target;
        target.set(0, 0, 0);
        pose(camera, target, HOME_AZIMUTH, DEFAULT_RADIUS);
        const ortho = camera as Ortho;
        ortho.zoom = homeZoom.current;
        ortho.updateProjectionMatrix();
        fly.current = null;
        snap.current = null;
        rig.update();
      },
      turn: (direction) => {
        const rig = controls.current;
        if (!rig) return;
        const from = azimuthOf(camera, rig.target);
        snap.current = { start: performance.now(), from, to: from + direction * (Math.PI / 2) };
        fly.current = null;
        attractOn.current = false;
      },
    };
    api.current = handle;
    const el = gl.domElement;
    let startX = 0;
    let right = false;
    const down = (event: PointerEvent) => {
      attractOn.current = false;
      if (event.button !== 2) return;
      right = true;
      startX = event.clientX;
    };
    const up = (event: PointerEvent) => {
      if (!right || event.button !== 2) return;
      right = false;
      const dx = event.clientX - startX;
      if (Math.abs(dx) < 36) return;
      handle.turn(dx > 0 ? -1 : 1);
    };
    const block = (event: Event) => event.preventDefault();
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    el.addEventListener("contextmenu", block);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      el.removeEventListener("contextmenu", block);
      if (api.current === handle) api.current = null;
    };
    // map identity changes when scores change; flyTo should see the latest stations.
  }, [api, camera, gl, map]);

  useFrame(() => {
    const rig = controls.current;
    if (!rig) return;
    if (!fitted.current && size.width > 10 && size.height > 10) {
      fitted.current = true;
      frameHome();
    }
    if (fitted.current && gl.domElement.dataset.floorFrame !== "1") {
      gl.domElement.dataset.floorFrame = "1";
    }
    const now = performance.now();
    if (fly.current) {
      const u = smooth((now - fly.current.start) / FLY_MS);
      camera.position.lerpVectors(fly.current.fromPos, fly.current.toPos, u);
      rig.target.lerpVectors(fly.current.fromTarget, fly.current.toTarget, u);
      if (u >= 1) fly.current = null;
    } else if (snap.current) {
      const u = smooth((now - snap.current.start) / SNAP_MS);
      const az = snap.current.from + (snap.current.to - snap.current.from) * u;
      pose(camera, rig.target, az, radiusOf(camera, rig.target));
      if (u >= 1) snap.current = null;
    } else if (attractOn.current) {
      const az = HOME_AZIMUTH + Math.sin(now / 1400) * 0.12;
      pose(camera, rig.target, az, DEFAULT_RADIUS);
    }
    const { minX, maxX, minZ, maxZ } = map.bounds;
    const nx = Math.min(maxX, Math.max(minX, rig.target.x));
    const nz = Math.min(maxZ, Math.max(minZ, rig.target.z));
    if (nx !== rig.target.x || nz !== rig.target.z) {
      camera.position.x += nx - rig.target.x;
      camera.position.z += nz - rig.target.z;
      rig.target.x = nx;
      rig.target.z = nz;
    }
    rig.target.y = 0;
    rig.update();
  });

  return (
    <MapControls
      ref={controls as never}
      makeDefault
      enableRotate={false}
      enableDamping
      dampingFactor={0.12}
      minPolarAngle={ISO_POLAR}
      maxPolarAngle={ISO_POLAR}
      minZoom={8}
      maxZoom={80}
      zoomSpeed={0.7}
      screenSpacePanning
    />
  );
}

function Label({ position, children, color = "#16181D" }: { position: [number, number, number]; children: string; color?: string }) {
  return (
    <Billboard position={position}>
      <Text fontSize={0.28} color={color} anchorX="center" anchorY="middle" outlineWidth={0.016} outlineColor="#ffffff">
        {children}
      </Text>
    </Billboard>
  );
}

function Halo({ station, color, hovered }: { station: Station; color: string; hovered: boolean }) {
  if (!hovered && !station.glow) return null;
  return (
    <mesh position={[station.x, station.size[1] / 2, station.z]}>
      <boxGeometry args={[station.size[0] * 1.08, station.size[1] * 1.08, station.size[2] * 1.08]} />
      <meshBasicMaterial transparent opacity={0.05} depthWrite={false} color={color} />
      <Edges color={color} />
    </mesh>
  );
}

function MachineBody({ station, hot }: { station: Station; hot: boolean }) {
  const body = hot ? "#FDE3E0" : "#F4F6F8";
  return (
    <group>
      <mesh position={[0, 0.16, 0]}>
        <boxGeometry args={[1.4, 0.32, 1.1]} />
        <meshStandardMaterial color="#D5DAE1" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <boxGeometry args={[1.22, 0.62, 0.95]} />
        <meshStandardMaterial color={body} emissive={hot ? "#D92D20" : "#000000"} emissiveIntensity={hot ? 0.16 : 0} roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.68, 0.42]}>
        <boxGeometry args={[0.7, 0.32, 0.04]} />
        <meshStandardMaterial color="#8E98A8" metalness={0.35} roughness={0.25} />
      </mesh>
      <mesh position={[0.48, 1.12, -0.28]}>
        <cylinderGeometry args={[0.07, 0.07, 0.32, 8]} />
        <meshStandardMaterial color={hot ? "#D92D20" : "#1E6B3E"} emissive={hot ? "#D92D20" : "#1E6B3E"} emissiveIntensity={0.7} />
      </mesh>
    </group>
  );
}

function SteelStore({ alert }: { alert: boolean }) {
  const bar = alert ? "#E7B7B0" : "#9AA3B2";
  return (
    <group>
      {[-0.55, 0.55].map((x) =>
        [-0.4, 0.4].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.55, z]}>
            <boxGeometry args={[0.08, 1.1, 0.08]} />
            <meshStandardMaterial color="#5B616B" />
          </mesh>
        )),
      )}
      {[0.28, 0.62, 0.95].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 1.15, 8]} />
          <meshStandardMaterial color={bar} metalness={0.45} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function Beacon() {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const material = ref.current?.material as MeshStandardMaterial | undefined;
    if (material) material.emissiveIntensity = 0.3 + Math.abs(Math.sin(clock.elapsedTime * 4)) * 1.5;
  });
  return (
    <mesh ref={ref} position={[0, 1.55, 0]}>
      <sphereGeometry args={[0.14, 16, 16]} />
      <meshStandardMaterial color="#D92D20" emissive="#D92D20" emissiveIntensity={1} />
    </mesh>
  );
}

function CmmBody() {
  return (
    <group>
      <mesh position={[0, 0.18, 0]}>
        <boxGeometry args={[0.85, 0.28, 0.7]} />
        <meshStandardMaterial color="#E6E9EE" />
      </mesh>
      {[-0.28, 0.28].map((x) => (
        <mesh key={x} position={[x, 0.7, 0]}>
          <boxGeometry args={[0.08, 0.85, 0.08]} />
          <meshStandardMaterial color="#F7F8F6" />
        </mesh>
      ))}
      <mesh position={[0, 1.1, 0]}>
        <boxGeometry args={[0.72, 0.08, 0.12]} />
        <meshStandardMaterial color="#D5DAE1" />
      </mesh>
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.55, 8]} />
        <meshStandardMaterial color="#16181D" />
      </mesh>
      <Beacon />
    </group>
  );
}

function ReworkBody({ open }: { open: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.28, 0]}>
        <boxGeometry args={[1.2, 0.12, 0.85]} />
        <meshStandardMaterial color={open ? "#FFF1D1" : "#F4F6F8"} />
      </mesh>
      {[-0.48, 0.48].map((x) => (
        <mesh key={x} position={[x, 0.12, 0]}>
          <boxGeometry args={[0.08, 0.24, 0.7]} />
          <meshStandardMaterial color="#C5CCD6" />
        </mesh>
      ))}
      <mesh position={[0.35, 0.55, 0]}>
        <cylinderGeometry args={[0.08, 0.1, 0.28, 8]} />
        <meshStandardMaterial color="#E8590C" emissive="#E8590C" emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

function TruckBody() {
  return (
    <group>
      <mesh position={[-0.15, 0.38, 0]}>
        <boxGeometry args={[1.35, 0.45, 0.85]} />
        <meshStandardMaterial color="#F6D3BD" />
      </mesh>
      <mesh position={[0.7, 0.55, 0]}>
        <boxGeometry args={[0.55, 0.48, 0.78]} />
        <meshStandardMaterial color="#FFF4EC" />
      </mesh>
      <mesh position={[0.72, 0.62, 0.4]}>
        <boxGeometry args={[0.28, 0.22, 0.04]} />
        <meshStandardMaterial color="#9EC0E8" />
      </mesh>
      {[-0.45, 0.35].map((x) => (
        <mesh key={x} position={[x, 0.16, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.14, 0.14, 0.1, 10]} />
          <meshStandardMaterial color="#16181D" />
        </mesh>
      ))}
    </group>
  );
}

function Clickable({
  station,
  hovered,
  onHover,
  onPick,
  children,
}: {
  station: Station;
  hovered: boolean;
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
  children: ReactNode;
}) {
  const color = station.tone === "alert" || station.tone === "hold" ? "#D92D20" : "#E8590C";
  return (
    <group
      position={[station.x, 0, station.z]}
      onClick={(event) => {
        event.stopPropagation();
        onPick(station.id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        onHover(station.id);
      }}
      onPointerOut={() => onHover(null)}
    >
      {children}
      {hovered && <Halo station={{ ...station, x: 0, z: 0 }} color={color} hovered />}
      {station.label && (
        <Label position={[0, station.size[1] + 0.55, 0]} color={station.tone === "alert" ? "#B42318" : "#16181D"}>
          {station.label}
        </Label>
      )}
    </group>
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
      mesh.position.set(p[0] + (q[0] - p[0]) * f, 0.18, p[2] + (q[2] - p[2]) * f);
    };
    place(a.current, 0);
    place(b.current, 0.5);
  });
  return (
    <group>
      <mesh ref={a}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} />
      </mesh>
      <mesh ref={b}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

function SceneBody({
  map,
  countdown,
  active,
  hovered,
  onHover,
  onPick,
}: {
  map: FloorMap;
  countdown?: string;
  active: string | null;
  hovered: string | null;
  onHover: (id: string | null) => void;
  onPick: (id: string) => void;
}) {
  const pallets = map.stations.filter((station) => station.kind === "pallet");
  const glow = pallets.filter((station) => station.glow);
  const width = Math.max(12, map.bounds.maxX - map.bounds.minX);
  const depth = Math.max(12, map.bounds.maxZ - map.bounds.minZ);
  const span = Math.max(width, depth);
  const activeStation = map.stations.find((station) => station.id === active);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]}>
        <planeGeometry args={[span, span]} />
        <meshStandardMaterial color="#F4F5F2" roughness={1} />
      </mesh>
      <gridHelper args={[span, Math.max(8, Math.round(span / 1.5)), "#D5D9D4", "#E7E9E4"]} position={[0, 0, 0]} />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.28} scale={span} blur={2.2} far={3} color="#8E948C" />
      {map.paths.map((path) => {
        const points = path.points.map((point, index) => [point[0], 0.05 + index * 0.01, point[1]] as [number, number, number]);
        const color = PATH_COLOR[path.style];
        return (
          <group key={path.id}>
            <Line points={points} color={color} lineWidth={path.style === "documented" ? 4 : 2.5} dashed={path.style === "missing"} dashSize={0.28} gapSize={0.16} />
            <Pulses points={points} color={color} />
          </group>
        );
      })}
      {map.stations.filter((station) => station.kind !== "pallet").map((station) => (
        <Clickable key={station.id} station={station} hovered={hovered === station.id || active === station.id} onHover={onHover} onPick={onPick}>
          {station.kind === "lot" && <SteelStore alert={station.tone === "alert"} />}
          {station.kind === "machine" && <MachineBody station={station} hot={station.tone === "alert"} />}
          {station.kind === "cmm" && <CmmBody />}
          {station.kind === "rework" && <ReworkBody open={station.tone === "undecided"} />}
          {station.kind === "truck" && <TruckBody />}
          {station.kind === "truck" && countdown && (
            <Label position={[0, 1.7, 0]} color="#B4470A">{countdown}</Label>
          )}
        </Clickable>
      ))}
      <Instances limit={Math.max(1, pallets.length)}>
        <boxGeometry args={[0.95, 0.16, 0.75]} />
        <meshStandardMaterial roughness={0.8} />
        {pallets.map((station) => (
          <Instance key={`${station.id}-wood`} position={[station.x, 0.08, station.z]} color="#C4A574" />
        ))}
      </Instances>
      <Instances limit={Math.max(1, pallets.length)}>
        <boxGeometry args={[0.82, 0.28, 0.62]} />
        <meshStandardMaterial roughness={0.45} />
        {pallets.map((station) => (
          <Instance
            key={`${station.id}-load`}
            position={[station.x, 0.3, station.z]}
            color={PALLET_COLOR[station.tone] ?? PALLET_COLOR.neutral}
            scale={hovered === station.id || active === station.id ? 1.08 : 1}
            onClick={(event) => {
              event.stopPropagation();
              onPick(station.id);
            }}
            onPointerOver={(event) => {
              event.stopPropagation();
              onHover(station.id);
            }}
            onPointerOut={() => onHover(null)}
          />
        ))}
      </Instances>
      {glow.length > 0 && (
        <Instances limit={glow.length}>
          <boxGeometry args={[1.15, 0.05, 0.95]} />
          <meshBasicMaterial transparent opacity={0.45} toneMapped={false} />
          {glow.map((station) => (
            <Instance key={`${station.id}-glow`} position={[station.x, 0.03, station.z]} color={PALLET_COLOR[station.tone]} />
          ))}
        </Instances>
      )}
      {pallets.map((station) => station.label ? (
        <Label key={`${station.id}-label`} position={[station.x, 1.25, station.z]} color={station.tone === "hold" ? "#B42318" : station.tone === "clear" ? "#1D5FA0" : "#8A5A00"}>
          {station.label}
        </Label>
      ) : null)}
      {activeStation?.kind === "pallet" && (
        <mesh position={[activeStation.x, 0.3, activeStation.z]}>
          <boxGeometry args={[1.05, 0.5, 0.85]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color="#16181D" />
        </mesh>
      )}
    </group>
  );
}

export const FloorCanvas = forwardRef<FloorCanvasHandle, Props>(function FloorCanvas({ map, countdown, focusId, onSelect, attract }, ref) {
  const api = useRef<FloorCanvasHandle>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  useImperativeHandle(ref, () => ({
    flyTo: (id: string) => api.current?.flyTo(id),
    resetView: () => api.current?.resetView(),
    turn: (direction) => api.current?.turn(direction),
  }));
  return (
    <Canvas
      orthographic
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      style={{ width: "100%", height: "100%", background: "#ffffff" }}
    >
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[8, 14, 6]} intensity={1.15} />
      <OrthographicCamera makeDefault position={[16, 18, 16]} zoom={22} near={-80} far={200} />
      <Rig map={map} attract={attract} api={api} />
      <SceneBody
        map={map}
        countdown={countdown}
        active={focusId ?? null}
        hovered={hovered}
        onHover={setHovered}
        onPick={(id) => onSelect?.(id)}
      />
      <Cursor hovered={hovered} />
    </Canvas>
  );
});

function Cursor({ hovered }: { hovered: string | null }) {
  const { gl } = useThree();
  useEffect(() => {
    gl.domElement.style.cursor = hovered ? "pointer" : "grab";
  }, [gl, hovered]);
  return null;
}
