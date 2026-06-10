"use client";

import { useMemo } from "react";
import { ContactShadows } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CarProfileAssembly } from "@/components/landing/scroll-story/CarProfileAssembly";
import { BUILD_STEPS, DRIVE_STANCE, buildStepState, profileLookTarget, stanceBlend, stepAt } from "@/lib/landing/car-features";
import { sideCameraDistance, SKETCH_VIEWBOX } from "@/lib/landing/car-profile-unified";

type Props = { progress: number; handoff?: boolean };

const CAM_SIDE_DIST = sideCameraDistance(SKETCH_VIEWBOX.w / SKETCH_VIEWBOX.h);

function CameraRig({ progress, handoff = false }: Props) {
  const { camera } = useThree();
  const look = useMemo(() => profileLookTarget(), []);
  const stance = stanceBlend(progress, handoff);

  useFrame(() => {
    camera.up.set(0, 0, 1);
    const sidePos = new THREE.Vector3(look.x, look.y + CAM_SIDE_DIST, look.z);
    const stancePos = look.clone().add(DRIVE_STANCE.cameraOffset);
    const pos = new THREE.Vector3().lerpVectors(sidePos, stancePos, stance);
    camera.position.lerp(pos, 0.09);
    camera.lookAt(look.x, look.y, look.z + DRIVE_STANCE.cameraLookLift * stance);
    if ("fov" in camera) {
      (camera as THREE.PerspectiveCamera).fov = THREE.MathUtils.lerp(22, 30, stance);
      camera.updateProjectionMatrix();
    }
  });

  return null;
}

export function CarBuild3DScene({ progress, handoff = false }: Props) {
  const stance = stanceBlend(progress, handoff);
  const ready = stepAt(progress, BUILD_STEPS.length - 1);

  return (
    <>
      {!handoff && <color attach="background" args={["#06080c"]} />}
      {!handoff && <fog attach="fog" args={["#0a0c12", 14, 28]} />}
      <CameraRig progress={progress} handoff={handoff} />
      <ambientLight intensity={0.44 + stance * 0.1} />
      <directionalLight position={[5, 8, 6]} intensity={1.2 + ready * 0.35} castShadow shadow-mapSize={[2048, 2048]} />
      <directionalLight position={[-4, -2, 5]} intensity={0.32} color={0x88b0e8} />
      <CarProfileAssembly progress={progress} handoff={handoff} />
      {!handoff && stance > 0.05 && (
        <ContactShadows position={[0, 0, 0.006]} opacity={0.36 + stance * 0.5} scale={18} blur={3} far={8} />
      )}
    </>
  );
}

export { BUILD_STEPS, buildStepState };
