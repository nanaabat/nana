"use client";

import { CarBuild3DCanvas } from "@/components/landing-aba/scroll-story/CarBuild3DCanvas";

type Props = {
  progress?: number;
};

/** Real 3D car from scroll story — same asset, cinematic closer-look scale. */
export function CloserCar3D({ progress = 1 }: Props) {
  return (
    <div className="esi-closer-apple__car3d" aria-hidden>
      <CarBuild3DCanvas progress={progress} inline />
    </div>
  );
}
