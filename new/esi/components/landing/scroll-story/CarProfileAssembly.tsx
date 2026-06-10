"use client";



import { useMemo, useRef } from "react";

import { Edges, Line } from "@react-three/drei";

import { useFrame } from "@react-three/fiber";

import * as THREE from "three";

import {

  BUILD_STEPS,

  DRIVE_STANCE,

  type FeatureId,

  WHEEL_CENTERS,

  WHEEL_RX,

  WHEEL_RY,

  buildStepState,

  featureProgress,

  stanceBlend,

  stepAt,

} from "@/lib/landing/car-features";

import {

  CAR_BODY_D,

  CAR_DOOR_D,

  CAR_GLASS_D,

  CAR_GROUND_D,

  CAR_HOOD_D,

  CAR_REAR_QUARTER_D,

  CAR_SILL_D,

} from "@/lib/landing/car-side-profile";

import {

  attachSlide,

  createPanelMesh,

  createWheelMesh,

  featureOutline,

} from "@/lib/landing/car-profile-mesh";

import {

  bodyProfileLine,

  glassProfileLine,

  groundProfileLine,

  WHEEL_SLOTS,

  type WheelSlotId,

} from "@/lib/landing/car-profile-unified";



type Props = { progress: number; handoff?: boolean };



const TYRE_FEATURES = new Set<FeatureId>([

  "rearTyreNear",

  "rearTyreFar",

  "frontTyreNear",

  "frontTyreFar",

]);



const FEATURE_OUTLINE: Partial<Record<FeatureId, string>> = {

  door: CAR_DOOR_D,

  chassis: CAR_BODY_D,

  hood: CAR_HOOD_D,

  rearQuarter: CAR_REAR_QUARTER_D,

  glass: CAR_GLASS_D,

  sill: CAR_SILL_D,

};



function wheelEllipsePoints(cx: number, cz: number, rx: number, ry: number, y = 0.03) {

  const pts: THREE.Vector3[] = [];

  for (let i = 0; i <= 40; i += 1) {

    const a = (i / 40) * Math.PI * 2;

    pts.push(new THREE.Vector3(cx + Math.cos(a) * rx, y, cz + Math.sin(a) * ry));

  }

  return pts;

}



function tyreHighlight(highlight: FeatureId | undefined, axle: 0 | 1): boolean {

  if (!highlight || !TYRE_FEATURES.has(highlight)) return false;

  const slot = WHEEL_SLOTS.find((w) => w.id === highlight);

  return slot?.axle === axle;

}



/** Complete 2D sketch — same paths as SketchBeat step 6. */

function SketchComplete({ alpha, highlight }: { alpha: number; highlight?: FeatureId }) {

  const body = useMemo(() => bodyProfileLine(), []);

  const glass = useMemo(() => glassProfileLine(), []);

  const [g0, g1] = useMemo(() => groundProfileLine(), []);



  if (alpha <= 0) return null;



  const highlightPath = highlight && !TYRE_FEATURES.has(highlight) && highlight !== "lights"

    ? FEATURE_OUTLINE[highlight]

    : null;

  const highlightRing = highlightPath ? featureOutline(highlightPath) : null;



  return (

    <group>

      <Line points={[g0, g1]} color="#a8ecd0" lineWidth={2.2} transparent opacity={alpha * 0.85} />

      <Line points={body} color="#ffffff" lineWidth={2.8} transparent opacity={alpha} />

      <Line points={glass} color="#aac8ff" lineWidth={1.7} transparent opacity={alpha * 0.88} />

      {WHEEL_CENTERS.map((w, i) => (

        <Line

          key={i}

          points={wheelEllipsePoints(w.x, w.z, WHEEL_RX, WHEEL_RY)}

          color={tyreHighlight(highlight, i as 0 | 1) ? "#a8ecd0" : "#ffffff"}

          lineWidth={tyreHighlight(highlight, i as 0 | 1) ? 2.6 : 2}

          transparent

          opacity={alpha * 0.92}

        />

      ))}

      {highlightRing && (

        <Line points={highlightRing} color="#7eb8ff" lineWidth={2.4} transparent opacity={alpha * 0.95} />

      )}

    </group>

  );

}



function ProfilePanel({

  feature,

  t,

  glass = false,

}: {

  feature: Exclude<FeatureId, WheelSlotId | "lights">;

  t: number;

  glass?: boolean;

}) {

  const geo = useMemo(() => createPanelMesh(feature, t > 0.6 ? 0.032 : 0.018), [feature, t > 0.6]);

  const slide = useMemo(() => attachSlide(feature, t), [feature, t]);



  if (t <= 0) return null;



  return (

    <group position={slide}>

      <mesh geometry={geo} castShadow receiveShadow>

        {glass ? (

          <meshPhysicalMaterial

            color={0x9ec8ff}

            metalness={0.04}

            roughness={0.02}

            transmission={0.86}

            thickness={0.4}

            transparent

            opacity={t * 0.9}

          />

        ) : (

          <meshStandardMaterial

            color={feature === "sill" ? 0x3a4450 : feature === "chassis" ? 0xc4d0e4 : 0xb8c8dc}

            metalness={feature === "sill" ? 0.28 : 0.55}

            roughness={feature === "sill" ? 0.62 : 0.24}

            transparent

            opacity={0.88 + t * 0.12}

          />

        )}

      </mesh>

      {t < 0.92 && (

        <Edges geometry={geo} threshold={12}>

          <lineBasicMaterial color={0xf0f4ff} transparent opacity={0.35 + t * 0.4} />

        </Edges>

      )}

    </group>

  );

}



function ProfileWheel({ slot, t, steer }: { slot: (typeof WHEEL_SLOTS)[number]; t: number; steer: number }) {

  const wheel = useMemo(() => createWheelMesh(), []);

  const hub = WHEEL_CENTERS[slot.axle];

  const slide = useMemo(() => attachSlide(slot.id, t), [slot.id, t]);



  if (t <= 0) return null;



  const isFront = slot.axle === 1;



  return (

    <group

      position={[hub.x + slide.x, slot.y + slide.y, hub.z + slide.z]}

      rotation={[0, 0, isFront ? steer : 0]}

    >

      <primitive object={wheel.clone()} scale={t} />

    </group>

  );

}



function LightsPart({ t }: { t: number }) {

  if (t <= 0) return null;

  const slide = attachSlide("lights", t);

  return (

    <group position={slide}>

      <mesh position={[1.38, 0.14, 0.2]}>

        <boxGeometry args={[0.1, 0.05, 0.06]} />

        <meshStandardMaterial color={0xfff0d8} emissive={0xffc060} emissiveIntensity={0.9 * t} />

      </mesh>

      <mesh position={[1.38, 0.14, -0.2]}>

        <boxGeometry args={[0.1, 0.05, 0.06]} />

        <meshStandardMaterial color={0xfff0d8} emissive={0xffc060} emissiveIntensity={0.9 * t} />

      </mesh>

      <mesh position={[-1.42, 0.1, 0.16]}>

        <boxGeometry args={[0.06, 0.04, 0.08]} />

        <meshStandardMaterial color={0xff2233} emissive={0xff1122} emissiveIntensity={0.65 * t} />

      </mesh>

    </group>

  );

}



function RoadSurface({ t }: { t: number }) {

  if (t <= 0) return null;

  return (

    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -0.004]} receiveShadow>

      <planeGeometry args={[9, 6]} />

      <meshStandardMaterial color={0x2c3038} metalness={0.1} roughness={0.9} transparent opacity={0.55 + t * 0.45} />

    </mesh>

  );

}



export function CarProfileAssembly({ progress, handoff = false }: Props) {

  const pivot = useRef<THREE.Group>(null);

  const { phase } = buildStepState(progress);

  const stance = stanceBlend(progress, handoff);

  const steer = stance * DRIVE_STANCE.frontSteer;

  const ready = handoff ? 0 : stepAt(progress, BUILD_STEPS.length - 1);



  const chassisStep = BUILD_STEPS.findIndex((s) => s.feature === "chassis");

  const profileAlpha = handoff ? 1 : phase === 0 ? 1 : Math.max(0.15, 1 - stepAt(progress, chassisStep) * 0.75);

  const highlight = handoff ? undefined : BUILD_HIGHLIGHT(phase);



  const tyreProgress = (id: WheelSlotId) => featureProgress(progress, id, handoff);

  const door = featureProgress(progress, "door", handoff);

  const chassis = featureProgress(progress, "chassis", handoff);

  const hood = featureProgress(progress, "hood", handoff);

  const rearQuarter = featureProgress(progress, "rearQuarter", handoff);

  const glass = featureProgress(progress, "glass", handoff);

  const sill = featureProgress(progress, "sill", handoff);

  const lights = featureProgress(progress, "lights", handoff);

  const anyTyre = WHEEL_SLOTS.some((s) => tyreProgress(s.id) > 0);

  const roadT = handoff ? 0 : Math.min(1, (anyTyre ? 0.25 : 0) + ready);



  useFrame(() => {

    if (!pivot.current) return;

    pivot.current.rotation.z = handoff ? 0 : THREE.MathUtils.lerp(0, DRIVE_STANCE.carYaw, stance);

  });



  return (

    <>

      <RoadSurface t={roadT} />

      <group ref={pivot}>

        <SketchComplete alpha={profileAlpha} highlight={highlight} />



        {WHEEL_SLOTS.map((slot) => (

          <ProfileWheel key={slot.id} slot={slot} t={tyreProgress(slot.id)} steer={steer} />

        ))}



        <ProfilePanel feature="door" t={door} />

        <ProfilePanel feature="chassis" t={chassis} />

        <ProfilePanel feature="hood" t={hood} />

        <ProfilePanel feature="rearQuarter" t={rearQuarter} />

        <ProfilePanel feature="glass" t={glass} glass />

        <ProfilePanel feature="sill" t={sill} />



        <LightsPart t={lights} />

      </group>

    </>

  );

}



function BUILD_HIGHLIGHT(phase: number): FeatureId | undefined {

  return BUILD_STEPS[phase]?.feature ?? undefined;

}
