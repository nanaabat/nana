"use client";

import { GameWorldScrollVideos } from "@/components/landing-aba/neo-feature/GameWorldScrollVideos";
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
 * Neo time-machine stage: headlines + scroll-scrubbed Higgsfield game videos.
 * Videos already include the iPad product shot, so they replace the CSS shell.
 */
export function NeoFeatureStage({ progress }: Props) {
  const theme = useEsiTheme();
  const isDark = theme === "dark";
  const p = progress;

  const enter = easeOutCubic(seg(p, 0, isDark ? 0.08 : 0.06));
  /* Screen wakes immediately so the iPad video is visible as soon as the section sticks. */
  const screenOn = Math.max(0.55, seg(p, 0, isDark ? 0.12 : 0.1));
  const scrub = seg(p, 0.26, 0.52);
  const compare = seg(p, isDark ? 0.56 : 0.58, isDark ? 0.86 : 0.88);
  const zoom = seg(p, isDark ? 0.88 : 0.8, 0.98);

  const capV40 = clamp01(seg(p, 0.14, 0.22) * (1 - seg(p, 0.26, 0.34)));
  const capScrub = clamp01(seg(p, 0.28, 0.36) * (1 - seg(p, 0.48, 0.56)));
  const capV80 = clamp01(seg(p, 0.48, 0.56) * (1 - seg(p, 0.58, 0.66)));
  const capCompare = clamp01(seg(p, 0.6, 0.7) * (1 - seg(p, 0.9, 0.98)));

  const stageStyle = {
    "--neo-enter": enter,
    "--neo-screen": screenOn,
    "--neo-scrub": scrub,
    "--neo-compare": compare,
    "--neo-zoom": zoom,
  } as CSSProperties;

  return (
    <div className="esi-neo-feature__stage esi-neo-feature__stage--video" style={stageStyle}>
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

      <div
        className="esi-neo-feature__device esi-neo-feature__device--video"
        style={
          {
            opacity: 0.2 + enter * 0.8,
            transform: `scale(${0.92 + enter * 0.08 + zoom * 0.06})`,
          } as CSSProperties
        }
      >
        <GameWorldScrollVideos
          progress={p}
          screenOn={screenOn}
          scrub={scrub}
          compare={compare}
        />
      </div>
    </div>
  );
}
