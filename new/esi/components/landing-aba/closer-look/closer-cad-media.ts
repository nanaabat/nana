/**
 * Closer-look CAD stills (Higgsfield-generated) — one visual per tool bubble.
 * Assets: /public/product/closer/
 */

import type { CloserId } from "@/components/landing-aba/closer-look/closer-look-data";

export type CloserCadStill = {
  src: string;
  file: string;
  caption: string;
};

export const CLOSER_CAD: Record<CloserId, CloserCadStill> = {
  capture: {
    src: "/product/closer/capture.png",
    file: "chassis.3dm",
    caption: "Every save · a moment",
  },
  collaborate: {
    src: "/product/closer/together.png",
    file: "chassis.3dm",
    caption: "Same file · live",
  },
  branch: {
    src: "/product/closer/branch.png",
    file: "explore-a.3dm",
    caption: "Two directions",
  },
  merge: {
    src: "/product/closer/combine.png",
    file: "chassis.3dm",
    caption: "Fold both lines",
  },
  compare: {
    src: "/product/closer/compare.png",
    file: "v05 ◇ v08",
    caption: "What changed",
  },
  restore: {
    src: "/product/closer/restore.png",
    file: "v03.3dm",
    caption: "Land a checkpoint",
  },
  machine: {
    src: "/product/closer/machine.png",
    file: "chronicle",
    caption: "Scrub every moment",
  },
};
