import type { ChapterId } from "@/lib/copy/chapters";
import { fade } from "@/lib/landing/chapter-tablet-motion";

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
  /** Bold primary — molten orange, electric cyan, chrome */
  accent: string;
  /** Sharp specular edge — ice white / cyan rim */
  highlight: string;
  /** Deep body / shadow tone */
  deep: string;
  /** Metallic node fill — no soft glow */
  surface: string;
  relation: "inherit" | "unite" | "split";
  stamps: string[];
  file: string;
};

export const CHAPTER_META: Record<ChapterId, ChapterMeta> = {
  inherit: {
    title: "Inherit",
    teaching: "Branch from parent. Geometry, materials, and intent carry forward.",
    accent: "#4db8ff",
    highlight: "#e8f4ff",
    deep: "#0a1628",
    surface: "#142a4a",
    relation: "inherit",
    stamps: ["v01", "v02", "v03"],
    file: "collection.trunk",
  },
  rejoin: {
    title: "Rejoin",
    teaching: "Peel off the trunk. Work solo. Merge back — nothing lost.",
    accent: "#e85d1a",
    highlight: "#7dd3fc",
    deep: "#140a04",
    surface: "#3d1808",
    relation: "unite",
    stamps: ["trunk", "solo", "merged"],
    file: "solo.branch",
  },
  fork: {
    title: "Fork",
    teaching: "Build on their design. Your work protected. Theirs cited.",
    accent: "#dce4ee",
    highlight: "#ff6b2b",
    deep: "#08090c",
    surface: "#1c2129",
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
