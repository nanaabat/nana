/**
 * Higgsfield chapter media — Inherit · Rejoin · Fork.
 * Stills + short Seedance explain loops for the iPad Time Machine screen.
 * Assets: /public/product/chapters/
 */

import type { ChapterId } from "@/lib/copy/chapters";

export type ChapterStill = {
  src: string;
  video?: string;
  headline: string;
  caption: string;
};

export const CHAPTER_STILLS: Record<ChapterId, ChapterStill> = {
  inherit: {
    src: "/product/chapters/inherit.png",
    video: "/product/chapters/inherit.mp4",
    headline: "Inherit.",
    caption: "Branch from parent — you inherit their CAD files.",
  },
  rejoin: {
    src: "/product/chapters/rejoin.png",
    video: "/product/chapters/rejoin.mp4",
    headline: "Rejoin.",
    caption: "Work the window on your branch, then merge it into the house.",
  },
  fork: {
    src: "/product/chapters/fork.png",
    video: "/product/chapters/fork.mp4",
    headline: "Fork.",
    caption: "Fork their vault and contents, then build on top.",
  },
};
