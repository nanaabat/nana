"use client";

import { CompareOptionsCarousel } from "@/components/landing-aba/neo-feature/CompareOptionsCarousel";
import { GameWorldCompareScreen } from "@/components/landing-aba/fashion-collab/GameWorldCompareScreen";
import { NeoIpadCompareShell } from "@/components/landing-aba/neo-feature/NeoIpadCompareShell";
import type { CSSProperties } from "react";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function seg(progress: number, a: number, b: number) {
  return clamp01((progress - a) / (b - a));
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

type Props = {
  progress: number;
};

export function NeoFeatureStage({ progress }: Props) {
  const p = progress;

  const enter = easeOutCubic(seg(p, 0, 0.08));
  const screenOn = easeOutCubic(seg(p, 0.04, 0.16));
  const scrub = seg(p, 0.26, 0.52);
  const compare = seg(p, 0.56, 0.74);
  const options = seg(p, 0.7, 0.92);
  const zoom = seg(p, 0.88, 0.98);

  /* Apple-style rig: edge-on (90°) → low tilt → face-on */
  const face = easeOutCubic(seg(p, 0.08, 0.28));
  const edge = clamp01(1 - face * 1.15);
  const tiltX = 52 * edge + 8 * (1 - edge) - zoom * 4;
  const tiltY = -82 * edge + 6 * (1 - edge);
  const scale = 0.68 + enter * 0.06 + face * 0.22 + zoom * 0.14;

  /* Cover-flow carousel index 0 → 2 */
  const carouselSlide = clamp01((options - 0.04) / 0.88) * 2;

  const capV40 = clamp01(seg(p, 0.14, 0.22) * (1 - seg(p, 0.26, 0.34)));
  const capScrub = clamp01(seg(p, 0.28, 0.36) * (1 - seg(p, 0.48, 0.56)));
  const capV80 = clamp01(seg(p, 0.48, 0.56) * (1 - seg(p, 0.58, 0.66)));
  const capCompare = clamp01(seg(p, 0.6, 0.7) * (1 - seg(p, 0.9, 0.98)));

  const stageStyle = {
    "--neo-enter": enter,
    "--neo-screen": screenOn,
    "--neo-scrub": scrub,
    "--neo-compare": compare,
    "--neo-options": options,
    "--neo-zoom": zoom,
    "--neo-edge": edge,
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
        <NeoIpadCompareShell
          enter={enter}
          screenOn={screenOn}
          tiltX={tiltX}
          tiltY={tiltY}
          edge={edge}
          scale={scale}
          zoom={zoom}
        >
          <GameWorldCompareScreen
            screenOn={screenOn}
            scrub={scrub}
            compare={compare}
            options={options}
            zoom={zoom}
            carouselSlide={carouselSlide}
          />
          <CompareOptionsCarousel slide={carouselSlide} visible={options} />
        </NeoIpadCompareShell>
      </div>
    </div>
  );
}
