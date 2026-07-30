"use client";

import { GameWorldCompareScreen } from "@/components/landing/fashion-collab/GameWorldCompareScreen";
import { NeoLaptopShell } from "@/components/landing/fashion-collab/NeoLaptopShell";
import type { CSSProperties } from "react";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function seg(progress: number, a: number, b: number) {
  return clamp01((progress - a) / (b - a));
}

type Props = {
  progress: number;
};

export function NeoFeatureStage({ progress }: Props) {
  const p = progress;

  const enter = seg(p, 0, 0.06);
  const lidOpen = seg(p, 0, 0.14);
  const screenOn = seg(p, 0.02, 0.1);
  /* Once the screen wakes, swing camera to a frontal view so it is readable */
  const cameraYaw = screenOn > 0.06 ? clamp01(Math.max(screenOn, seg(p, 0.04, 0.1))) : seg(p, 0.04, 0.1);
  const cameraTilt = 1;
  const scrub = seg(p, 0.28, 0.52);
  const compare = seg(p, 0.58, 0.78);
  const options = seg(p, 0.74, 0.9);
  const zoom = seg(p, 0.8, 0.98);

  const capV40 = clamp01(seg(p, 0.14, 0.22) * (1 - seg(p, 0.26, 0.34)));
  const capScrub = clamp01(seg(p, 0.28, 0.36) * (1 - seg(p, 0.48, 0.56)));
  const capV80 = clamp01(seg(p, 0.48, 0.56) * (1 - seg(p, 0.58, 0.66)));
  const capCompare = clamp01(seg(p, 0.6, 0.7) * (1 - seg(p, 0.9, 0.98)));

  const stageStyle = {
    "--neo-enter": enter,
    "--neo-lid-open": lidOpen,
    "--neo-yaw": cameraYaw,
    "--neo-tilt": cameraTilt,
    "--neo-screen": screenOn,
    "--neo-scrub": scrub,
    "--neo-compare": compare,
    "--neo-options": options,
    "--neo-zoom": zoom,
  } as CSSProperties;

  return (
    <div className="esi-neo-feature__stage" style={stageStyle}>
      <div className="esi-neo-feature__copy" aria-hidden>
        <p
          className="esi-neo-feature__eyebrow"
          style={{ opacity: Math.max(capV40, capScrub, capCompare) * 0.95 }}
        >
          Your time machine
        </p>

        <div className="esi-neo-feature__headlines">
          <p className="esi-neo-feature__headline" style={{ opacity: capV40 }}>
            Rewind to <span className="esi-neo-feature__ver">v40</span>.
          </p>
          <p className="esi-neo-feature__headline" style={{ opacity: capScrub }}>
            Fast forward <span className="esi-neo-feature__ver">40 versions</span>.
          </p>
          <p className="esi-neo-feature__headline" style={{ opacity: capV80 }}>
            Land on <span className="esi-neo-feature__ver">v80</span>.
          </p>
          <p className="esi-neo-feature__headline" style={{ opacity: capCompare }}>
            Compare options. Ship your world.
          </p>
        </div>

        <p className="esi-neo-feature__zoom-line" style={{ opacity: capCompare }}>
          <span className="esi-neo-feature__accent">Same 2D game world.</span>{" "}
          <span className="esi-neo-feature__soft">Keep the old build, merge, or ship the new one.</span>
        </p>
      </div>

      <div className="esi-neo-feature__device">
        <NeoLaptopShell
          enter={enter}
          lidOpen={lidOpen}
          cameraYaw={cameraYaw}
          cameraTilt={cameraTilt}
          screenOn={screenOn}
          zoom={zoom}
        >
          <GameWorldCompareScreen
            screenOn={screenOn}
            scrub={scrub}
            compare={compare}
            options={options}
            zoom={zoom}
          />
        </NeoLaptopShell>
      </div>
    </div>
  );
}
