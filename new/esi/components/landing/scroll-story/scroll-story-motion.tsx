"use client";

import { createContext, useContext, type ReactNode } from "react";

export type ScrollStoryMotion = {
  beatId: string;
  localT: number;
  focus: number;
  /** Last ~12% of sketch — 3D canvas fades in under identical profile */
  sketchHandoff: number;
};

const Ctx = createContext<ScrollStoryMotion>({
  beatId: "",
  localT: 0,
  focus: 0,
  sketchHandoff: 0,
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
