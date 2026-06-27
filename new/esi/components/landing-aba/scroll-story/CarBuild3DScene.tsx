"use client";

import { useMemo } from "react";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CarProfileAssembly } from "@/components/landing-aba/scroll-story/CarProfileAssembly";
import { DRIVE_STANCE, profileLookTarget, stancePhase } from "@/lib/landing/car-features";
import { sideCameraDistance, SKETCH_VIEWBOX } from "@/lib/landing/car-profile-unified";

type Props = { progress: number; inline?: boolean };

const CAM_SIDE_DIST = sideCameraDistance(SKETCH_VIEWBOX.w / SKETCH_VIEWBOX.h);

function CameraRig({ progress, inline = false }: Props) {
  const { camera } = useThree();
  const look = useMemo(() => profileLookTarget(), []);
  const stance = stancePhase(progress);

  useFrame(() => {
    camera.up.set(0, 0, 1);
    const sidePos = new THREE.Vector3(look.x, look.y + CAM_SIDE_DIST, look.z);
    const stancePos = look.clone().add(DRIVE_STANCE.cameraOffset);
    const pos = new THREE.Vector3().lerpVectors(sidePos, stancePos, inline ? 0 : stance);
    camera.position.lerp(pos, 0.09);
    camera.lookAt(look.x, look.y, look.z + DRIVE_STANCE.cameraLookLift * (inline ? 0 : stance));
    if ("fov" in camera) {
      (camera as THREE.PerspectiveCamera).fov = THREE.MathUtils.lerp(22, 30, inline ? 0 : stance);
      camera.updateProjectionMatrix();
    }
  });

  return null;
}

/** In-scene studio — streaked reflections on the car paint, no network/HDR needed. (Z is up here.) */
function StudioEnvironment() {
  return (
    <Environment resolution={256} frames={1} background={false}>
      <Lightformer intensity={3.2} form="rect" position={[0, 0, 5]} scale={[10, 10, 1]} />
      <Lightformer intensity={1.8} form="rect" color="#dfeaff" position={[4, 0, 2]} scale={[2, 8, 1]} />
      <Lightformer intensity={1.8} form="rect" color="#dfeaff" position={[-4, 0, 2]} scale={[2, 8, 1]} />
      <Lightformer intensity={2.4} form="ring" color="#a8ecd0" position={[3, 3, 2]} scale={2.5} />
      <Lightformer intensity={1.2} form="rect" position={[0, -4, 3]} scale={[8, 3, 1]} />
    </Environment>
  );
}

export function CarBuild3DScene({ progress, inline = false }: Props) {
  const stance = inline ? 0 : stancePhase(progress);

  return (
    <>
      {!inline && <color attach="background" args={["#05070b"]} />}
      {!inline && <fog attach="fog" args={["#070a10", 16, 34]} />}
      <CameraRig progress={progress} inline={inline} />
      <StudioEnvironment />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 7, 8]} intensity={1.5 + stance * 0.4} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-5, -3, 6]} intensity={0.5} color={0x9ec0ff} />
      <spotLight position={[0, 0, 9]} angle={0.5} penumbra={1} intensity={1.2} color={0xa8ecd0} />
      <CarProfileAssembly progress={progress} />
      {!inline && stance > 0.05 && (
        <ContactShadows position={[0, 0, 0.008]} opacity={0.4 + stance * 0.5} scale={20} blur={2.6} far={9} />
      )}
    </>
  );
}
