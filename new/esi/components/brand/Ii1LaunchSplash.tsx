"use client";

import { useEffect, useState } from "react";
import {
  II1_SPLASH_DISPLAY_AT_MS,
  II1_SPLASH_FULL_AT_MS,
  II1_SPLASH_TOTAL_MS,
  markIi1LaunchSplashSeen,
  shouldPlayIi1LaunchSplash,
} from "@/lib/ii1/splash";
import {
  II1_SPLASH_HARD_CAP_MS,
  waitForPhoneHomeReady,
} from "@/lib/ii1/phone-boot";
import { prefetchExploreTabData } from "@/lib/ii1/explore-tab-data";
import { isIi1StandaloneDisplay } from "@/lib/ii1/standalone-display";
import "@/app/ii1-splash.css";

type Phase = "boot" | "mark" | "full" | "display" | "exit" | "done";

type Props = {
  /** Always play (phone design preview). */
  force?: boolean;
  /** Preview inside /explore/phone device frame. */
  phonePreview?: boolean;
  /** Called when splash finishes and Ladder home should show. */
  onDone?: () => void;
  className?: string;
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * Instagram-fast II.I open: logo spring → full design → logo-only home beat → Ladder.
 * Holds reveal until home is ready (or hard cap) so feed + dock are live under the fade.
 */
export function Ii1LaunchSplash({
  force = false,
  phonePreview = false,
  onDone,
  className = "",
}: Props) {
  const [phase, setPhase] = useState<Phase>("boot");
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const narrowPhone = window.matchMedia("(max-width: 820px)").matches;
    const play = shouldPlayIi1LaunchSplash({
      force,
      phonePreview,
      standalone: isIi1StandaloneDisplay(),
      narrowPhone,
    });
    if (!play) {
      setPhase("done");
      onDone?.();
      return;
    }

    setActive(true);
    prefetchExploreTabData();
    if (!force && !phonePreview) {
      markIi1LaunchSplashSeen();
    }

    let cancelled = false;
    const finish = () => {
      if (cancelled) return;
      setPhase("done");
      setActive(false);
      onDone?.();
    };

    const revealWhenReady = async (minMs: number) => {
      await Promise.all([
        delay(minMs),
        Promise.race([waitForPhoneHomeReady(), delay(II1_SPLASH_HARD_CAP_MS)]),
      ]);
      if (cancelled) return;
      setPhase("exit");
      await delay(220);
      finish();
    };

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setPhase("display");
      void revealWhenReady(180);
      return () => {
        cancelled = true;
      };
    }

    const timers: number[] = [];
    setPhase("mark");
    timers.push(window.setTimeout(() => setPhase("full"), II1_SPLASH_FULL_AT_MS));
    timers.push(window.setTimeout(() => setPhase("display"), II1_SPLASH_DISPLAY_AT_MS));
    void revealWhenReady(II1_SPLASH_TOTAL_MS);

    return () => {
      cancelled = true;
      for (const id of timers) window.clearTimeout(id);
    };
    // Intentionally omit onDone: parent callbacks often change identity each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- play once on mount / force flags
  }, [force, phonePreview]);

  if (phase === "done" || !active) return null;

  const cls = [
    "ii1-splash",
    phonePreview ? "ii1-splash--preview" : "",
    `ii1-splash--${phase}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cls} role="presentation" aria-hidden>
      <div className="ii1-splash__stage">
        <img
          className="ii1-splash__mark"
          src="/brand/ii1-mark-3d.png"
          alt=""
          width={612}
          height={490}
          draggable={false}
          fetchPriority="high"
          decoding="async"
        />
        <img
          className="ii1-splash__full"
          src="/brand/ii1-splash-full.png"
          alt=""
          width={1024}
          height={1024}
          draggable={false}
          fetchPriority="high"
          decoding="async"
        />
      </div>
    </div>
  );
}
