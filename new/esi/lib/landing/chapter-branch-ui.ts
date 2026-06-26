import type { ChapterId } from "@/lib/copy/chapters";
import { fade } from "@/lib/landing/chapter-tablet-motion";

/** Shared white ink on black — chapters differ by diagram story, not hue. */
export const CHAPTER_INK = {
  accent: "rgba(255, 255, 255, 0.88)",
  highlight: "#ffffff",
  deep: "rgba(255, 255, 255, 0.38)",
  surface: "rgba(255, 255, 255, 0.1)",
  track: "rgba(255, 255, 255, 0.12)",
  muted: "rgba(255, 255, 255, 0.48)",
} as const;

export type BranchNode = {
  id: string;
  label: string;
  meta?: string;
  depth: number;
  reveal: number;
};

export type ChapterMeta = {
  title: string;
  teaching: string;
  accent: string;
  highlight: string;
  deep: string;
  surface: string;
  relation: "inherit" | "unite" | "split";
  stamps: string[];
  file: string;
  /** Short label on spine mini-map */
  spineLabel: string;
};

export const CHAPTER_META: Record<ChapterId, ChapterMeta> = {
  inherit: {
    title: "Inherit",
    teaching: "Branch from parent. Geometry carries forward.",
    spineLabel: "PARENT LINE",
    accent: CHAPTER_INK.accent,
    highlight: CHAPTER_INK.highlight,
    deep: CHAPTER_INK.deep,
    surface: CHAPTER_INK.surface,
    relation: "inherit",
    stamps: ["v01", "v02", "v03"],
    file: "collection.trunk",
  },
  rejoin: {
    title: "Rejoin",
    teaching: "Peel off. Work solo. Merge back.",
    spineLabel: "PEEL · REJOIN",
    accent: CHAPTER_INK.accent,
    highlight: CHAPTER_INK.highlight,
    deep: CHAPTER_INK.deep,
    surface: CHAPTER_INK.surface,
    relation: "unite",
    stamps: ["trunk", "solo", "merged"],
    file: "solo.branch",
  },
  fork: {
    title: "Fork",
    teaching: "Build on theirs. Yours stays cited.",
    spineLabel: "LICENSED FORK",
    accent: CHAPTER_INK.accent,
    highlight: CHAPTER_INK.highlight,
    deep: CHAPTER_INK.deep,
    surface: CHAPTER_INK.surface,
    relation: "split",
    stamps: ["theirs", "fork", "yours"],
    file: "licensed.fork",
  },
};

export function chapterBranchModel(id: ChapterId): { nodes: BranchNode[]; title: string } {
  switch (id) {
    case "inherit":
      return {
        title: CHAPTER_META.inherit.file,
        nodes: [
          { id: "v01", label: "v01", meta: "parent", depth: 0, reveal: 0.08 },
          { id: "v02", label: "v02", meta: "inherits", depth: 1, reveal: 0.32 },
          { id: "v03", label: "v03", meta: "extends", depth: 2, reveal: 0.58 },
        ],
      };
    case "rejoin":
      return {
        title: CHAPTER_META.rejoin.file,
        nodes: [
          { id: "trunk", label: "trunk", meta: "live", depth: 0, reveal: 0.06 },
          { id: "solo", label: "solo", meta: "peeled", depth: 1, reveal: 0.34 },
          { id: "merge", label: "merged", meta: "rejoined", depth: 0, reveal: 0.72 },
        ],
      };
    case "fork":
      return {
        title: CHAPTER_META.fork.file,
        nodes: [
          { id: "theirs", label: "theirs", meta: "published", depth: 0, reveal: 0.1 },
          { id: "fork", label: "fork", meta: "license", depth: 1, reveal: 0.38 },
          { id: "yours", label: "yours", meta: "cited", depth: 1, reveal: 0.62 },
        ],
      };
  }
}

export function nodeLit(p: number, reveal: number) {
  return fade(p, reveal, 0.22);
}

export function edgeLit(p: number, reveal: number) {
  return fade(p, reveal, 0.28);
}

export function chapterMeta(id: ChapterId) {
  return CHAPTER_META[id];
}
