"use client";

import { createContext, useContext, type ReactNode } from "react";

export type ScrollStoryMotion = {
  beatId: string;
  localT: number;
  focus: number;
  sketchHandoff: number;
  model3dProgress: number;
  /** 0→1 crossfade from landing hero spindle into scroll story */
  handoff: number;
  spindle: {
    activeIdx: number;
    trailEndIdx: number;
    stamp: string;
    isLive: boolean;
    accentArc: number;
    activePhase: number;
    phaseLit: number;
    momentRot: number;
  };
};

const defaultSpindle = {
  activeIdx: 0,
  trailEndIdx: 0,
  stamp: "live",
  isLive: true,
  accentArc: 0,
  activePhase: 0,
  phaseLit: 0,
  momentRot: 0,
};

const Ctx = createContext<ScrollStoryMotion>({
  beatId: "",
  localT: 0,
  focus: 0,
  sketchHandoff: 0,
  model3dProgress: 0,
  handoff: 0,
  spindle: defaultSpindle,
});

export function ScrollStoryMotionProvider({
  value,
  children,
}: {
  value: ScrollStoryMotion;
  children: ReactNode;
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useScrollStoryMotion() {
  return useContext(Ctx);
}
