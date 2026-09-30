"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { StoryboardSpindle } from "@/lib/landing/scroll-storyboard";

export type ScrollStoryMotion = {
  beatId: string;
  localT: number;
  focus: number;
  sketchHandoff: number;
  model3dProgress: number;
  /** 0→1 crossfade from landing hero spindle into scroll story */
  handoff: number;
  spindle: StoryboardSpindle;
  hud: { step: string; label: string };
};

export const DEFAULT_STORY_SPINDLE: StoryboardSpindle = {
  activeIdx: 0,
  trailEndIdx: 0,
  stamp: "live",
  isLive: true,
  accentArc: 0,
  activePhase: 0,
  phaseLit: 0,
  momentRot: 0,
  accentTo: 0,
  flashAt: -1,
  branchFrom: 2,
  branchTo: 2,
  pulse: 0,
};

export const DEFAULT_STORY_MOTION: ScrollStoryMotion = {
  beatId: "",
  localT: 0,
  focus: 0,
  sketchHandoff: 0,
  model3dProgress: 0,
  handoff: 0,
  spindle: DEFAULT_STORY_SPINDLE,
  hud: { step: "", label: "" },
};

const Ctx = createContext<ScrollStoryMotion>(DEFAULT_STORY_MOTION);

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
