"use client";

import { Canvas } from "@react-three/fiber";
import { CarBuild3DScene } from "@/components/landing/scroll-story/CarBuild3DScene";
import { profileLookTarget, sideCameraDistance, SKETCH_VIEWBOX } from "@/lib/landing/car-profile-unified";

type Props = { progress: number; handoff?: boolean };

const look = profileLookTarget();
const camDist = sideCameraDistance(SKETCH_VIEWBOX.w / SKETCH_VIEWBOX.h);

export function CarBuild3DCanvas({ progress, handoff = false }: Props) {
  return (
    <Canvas
      className="esi-ss-m3d-canvas"
      camera={{
        position: [look.x, look.y + camDist, look.z],
        up: [0, 0, 1],
        fov: 22,
        near: 0.1,
        far: 40,
      }}
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true }}
      shadows
    >
      <CarBuild3DScene progress={progress} handoff={handoff} />
    </Canvas>
  );
}
