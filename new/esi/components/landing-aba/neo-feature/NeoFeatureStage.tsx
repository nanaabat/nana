"use client";

import { CompareOptionsCarousel } from "@/components/landing-aba/neo-feature/CompareOptionsCarousel";
import { GameWorldCompareScreen } from "@/components/landing-aba/fashion-collab/GameWorldCompareScreen";
import { NeoLaptopShell } from "@/components/landing-aba/fashion-collab/NeoLaptopShell";
import { NeoIpadCompareShell } from "@/components/landing-aba/neo-feature/NeoIpadCompareShell";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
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

/**
 * Neo time-machine stage: keep the original device choreography,
 * with Higgsfield game-world media filling the screen.
 */
export function NeoFeatureStage({ progress }: Props) {
  const theme = useEsiTheme();
  const isDark = theme === "dark";
  const p = progress;

  const enter = easeOutCubic(seg(p, 0, isDark ? 0.08 : 0.06));
  const lidOpen = seg(p, 0, 0.14);
  const screenOn = seg(p, isDark ? 0.04 : 0.02, isDark ? 0.16 : 0.1);
  const cameraYaw = screenOn > 0.06 ? clamp01(Math.max(screenOn, seg(p, 0.04, 0.1))) : seg(p, 0.04, 0.1);
  const cameraTilt = 1;
  const scrub = seg(p, 0.26, 0.52);
  const compare = seg(p, isDark ? 0.56 : 0.58, isDark ? 0.74 : 0.78);
  const options = seg(p, isDark ? 0.7 : 0.74, isDark ? 0.92 : 0.9);
  const zoom = seg(p, isDark ? 0.88 : 0.8, 0.98);

  const edge = clamp01(1 - easeOutCubic(seg(p, 0.08, 0.28)) * 1.15);
  const face = easeOutCubic(seg(p, 0.08, 0.28));
  const tiltX = 52 * edge + 8 * (1 - edge) - zoom * 4;
  const tiltY = -82 * edge + 6 * (1 - edge);
  const scale = 0.68 + enter * 0.06 + face * 0.22 + zoom * 0.14;

  const carouselSlide = clamp01((options - 0.04) / 0.88) * 2;

  const capV40 = clamp01(seg(p, 0.14, 0.22) * (1 - seg(p, 0.26, 0.34)));
  const capScrub = clamp01(seg(p, 0.28, 0.36) * (1 - seg(p, 0.48, 0.56)));
  const capV80 = clamp01(seg(p, 0.48, 0.56) * (1 - seg(p, 0.58, 0.66)));
  const capCompare = clamp01(seg(p, 0.6, 0.7) * (1 - seg(p, 0.9, 0.98)));

  /* Light laptop: keep lid open + screen lit so purple-screen story never blanks */
  const deviceScreenOn = isDark ? screenOn : Math.max(screenOn, 0.85);
  const deviceLidOpen = isDark ? lidOpen : Math.max(lidOpen, 0.92);

  const stageStyle = isDark
    ? ({
        "--neo-enter": enter,
        "--neo-screen": screenOn,
        "--neo-scrub": scrub,
        "--neo-compare": compare,
        "--neo-options": options,
        "--neo-zoom": zoom,
        "--neo-edge": edge,
      } as CSSProperties)
    : ({
        "--neo-enter": enter,
        "--neo-lid-open": deviceLidOpen,
        "--neo-yaw": Math.max(cameraYaw, 0.9),
        "--neo-tilt": cameraTilt,
        "--neo-screen": deviceScreenOn,
        "--neo-scrub": scrub,
        "--neo-compare": compare,
        "--neo-options": options,
        "--neo-zoom": zoom,
      } as CSSProperties);

  const screen = (
    <GameWorldCompareScreen
      screenOn={deviceScreenOn}
      scrub={scrub}
      compare={compare}
      options={options}
      zoom={zoom}
    />
  );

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
            Start from the <span className="esi-neo-feature__ver">storyboard</span>.
          </p>
          <p className="esi-neo-feature__headline" style={{ opacity: capScrub }}>
            Same shot through <span className="esi-neo-feature__ver">CAD → scene</span>.
          </p>
          <p className="esi-neo-feature__headline" style={{ opacity: capV80 }}>
            Land on the <span className="esi-neo-feature__ver">final cinematic</span>.
          </p>
          <p className="esi-neo-feature__headline" style={{ opacity: capCompare }}>
            Two finals. Same shot. Pick a look.
          </p>
        </div>

        <p className="esi-neo-feature__zoom-line" style={{ opacity: capCompare }}>
          <span className="esi-neo-feature__accent">
            {isDark ? "Golden hour or snow." : "Purple hour or snow."}
          </span>{" "}
          <span className="esi-neo-feature__soft">Both are finished — choose the world you ship.</span>
        </p>
      </div>

      <div className="esi-neo-feature__device">
        {isDark ? (
          <NeoIpadCompareShell
            enter={enter}
            screenOn={screenOn}
            tiltX={tiltX}
            tiltY={tiltY}
            edge={edge}
            scale={scale}
            zoom={zoom}
          >
            {screen}
            <CompareOptionsCarousel slide={carouselSlide} visible={options} />
          </NeoIpadCompareShell>
        ) : (
          <NeoLaptopShell
            enter={enter}
            lidOpen={deviceLidOpen}
            cameraYaw={Math.max(cameraYaw, 0.9)}
            cameraTilt={cameraTilt}
            screenOn={deviceScreenOn}
            zoom={zoom}
            light
          >
            {screen}
            <CompareOptionsCarousel slide={carouselSlide} visible={options} />
          </NeoLaptopShell>
        )}
      </div>
    </div>
  );
}
