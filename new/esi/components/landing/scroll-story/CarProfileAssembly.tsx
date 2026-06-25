"use client";

import { useMemo, useRef } from "react";
import { Edges, Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  DRIVE_STANCE,
  WHEEL_CENTERS,
  WHEEL_RX,
  WHEEL_RY,
  bodyBuild,
  glassBuild,
  stancePhase,
  wheelBuild,
} from "@/lib/landing/car-features";
import { MeshReflectorMaterial } from "@react-three/drei";
import { createBodyShell, createGlassShell, createWheelMesh } from "@/lib/landing/car-profile-mesh";
import {
  bodyProfileLine,
  glassProfileLine,
  groundProfileLine,
  WHEEL_SLOTS,
} from "@/lib/landing/car-profile-unified";
import { profileLineAlpha } from "@/lib/landing/sketch-build-alpha";
import { useTmInkSolid } from "@/lib/theme/use-tm-ink";

type Props = { progress: number };

const WHEEL_Z_SQUASH = WHEEL_RY / WHEEL_RX;

function wheelEllipsePoints(cx: number, cz: number, rx: number, ry: number, y = 0.03) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    pts.push(new THREE.Vector3(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * ry));
  }
  return pts;
}

/** Remaining 2D profile lines — each dissolves as its 3D solid takes over. */
function SketchLines({ progress }: { progress: number }) {
  const inkSolid = useTmInkSolid();
  const body = useMemo(() => bodyProfileLine(), []);
  const glass = useMemo(() => glassProfileLine(), []);
  const [g0, g1] = useMemo(() => groundProfileLine(), []);

  const groundA = profileLineAlpha(progress, "ground");
  const bodyA = profileLineAlpha(progress, "body");
  const glassA = profileLineAlpha(progress, "glass");
  const wheelA = profileLineAlpha(progress, "wheel0");

  return (
    <group>
      {groundA > 0.02 && (
        <Line points={[g0, g1]} color="#a8ecd0" lineWidth={2.2} transparent opacity={groundA * 0.85} />
      )}
      {bodyA > 0.02 && (
        <Line points={body} color={inkSolid} lineWidth={2.8} transparent opacity={bodyA} />
      )}
      {glassA > 0.02 && (
        <Line points={glass} color="#aac8ff" lineWidth={1.7} transparent opacity={glassA * 0.88} />
      )}
      {wheelA > 0.02 &&
        WHEEL_CENTERS.map((w, i) => (
          <Line
            key={i}
            points={wheelEllipsePoints(w.x, w.z, WHEEL_RX, WHEEL_RY)}
            color={inkSolid}
            lineWidth={2}
            transparent
            opacity={wheelA * 0.92}
          />
        ))}
    </group>
  );
}

/** The single closed side profile, sculpted + pulled into depth — real car paint. */
function BodySolid({ t }: { t: number }) {
  const geo = useMemo(() => createBodyShell(), []);
  if (t <= 0.001) return null;
  return (
    <group scale={[1, Math.max(0.001, t), 1]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={0x1c2433}
          metalness={0.9}
          roughness={0.26}
          clearcoat={1}
          clearcoatRoughness={0.12}
          envMapIntensity={1.3}
        />
      </mesh>
      {t < 0.9 && (
        <Edges geometry={geo} threshold={16}>
          <lineBasicMaterial color={0xa8ecd0} transparent opacity={(1 - t) * 0.6} />
        </Edges>
      )}
    </group>
  );
}

/** Greenhouse glass — sculpted, tucked under the roofline. */
function GlassSolid({ t }: { t: number }) {
  const geo = useMemo(() => createGlassShell(), []);
  if (t <= 0.02) return null;
  return (
    <group scale={[1, Math.max(0.001, t), 1]}>
      <mesh geometry={geo}>
        <meshPhysicalMaterial
          color={0x101824}
          metalness={0.1}
          roughness={0.05}
          transmission={0.7}
          thickness={0.5}
          clearcoat={1}
          clearcoatRoughness={0.06}
          transparent
          opacity={0.62 + t * 0.32}
          envMapIntensity={1.6}
        />
      </mesh>
    </group>
  );
}

/** Tyre whose side silhouette matches the drawn ellipse, gaining thickness along Y. */
function ProfileWheel({ slot, t, steer }: { slot: (typeof WHEEL_SLOTS)[number]; t: number; steer: number }) {
  const wheel = useMemo(() => createWheelMesh(), []);
  const hub = WHEEL_CENTERS[slot.axle];
  if (t <= 0.02) return null;
  return (
    <group position={[hub.x, slot.y * t, hub.z]} rotation={[0, 0, slot.axle === 1 ? steer : 0]}>
      <group scale={[1, t, WHEEL_Z_SQUASH]}>
        <primitive object={wheel.clone()} />
      </group>
    </group>
  );
}

function RoadSurface({ t }: { t: number }) {
  if (t <= 0.02) return null;
  return (
    <mesh position={[0, 0, -0.014]} receiveShadow>
      <planeGeometry args={[26, 18]} />
      <MeshReflectorMaterial
        resolution={512}
        mirror={0.55}
        blur={[300, 80]}
        mixBlur={1.1}
        mixStrength={2.2}
        roughness={0.85}
        depthScale={0.8}
        minDepthThreshold={0.3}
        maxDepthThreshold={1.2}
        color={0x0a0d14}
        metalness={0.5}
        transparent
        opacity={0.4 + t * 0.55}
      />
    </mesh>
  );
}

export function CarProfileAssembly({ progress }: Props) {
  const pivot = useRef<THREE.Group>(null);
  const stance = stancePhase(progress);
  const steer = stance * DRIVE_STANCE.frontSteer;

  const wheelT = wheelBuild(progress);
  const bodyT = bodyBuild(progress);
  const glassT = glassBuild(progress);

  useFrame(() => {
    if (!pivot.current) return;
    pivot.current.rotation.z = THREE.MathUtils.lerp(0, DRIVE_STANCE.carYaw, stance);
  });

  return (
    <>
      <RoadSurface t={stance} />
      <group ref={pivot}>
        <SketchLines progress={progress} />

        {WHEEL_SLOTS.map((slot) => (
          <ProfileWheel key={slot.id} slot={slot} t={wheelT} steer={steer} />
        ))}

        <BodySolid t={bodyT} />
        <GlassSolid t={glassT} />
      </group>
    </>
  );
}
