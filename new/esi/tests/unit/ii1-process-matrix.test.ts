import { describe, expect, it } from "vitest";
import { II1_DEMO_POSTS, momentsToIi1Posts, processStampsToIi1 } from "@/lib/morpho/moment-to-ii1";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";
import {
  cellAt,
  clampProcessStamps,
  filledStepIndicesOnType,
  highestFilledTypeIndex,
  latestFilledStepOnType,
  nextFilledStepOnType,
  primaryProcessFace,
  processFilmstripUrls,
  processTypeCount,
  processTypeLabel,
  resolveProcessCursor,
  showProcessBoard,
  showProcessMatrix,
  type Ii1MediaStep,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";
import { dbProcessTypeCount, dbLastFilledStepOnType, dbNextStepOnType, dbCellFilled, parseProcessDrafts } from "@/lib/db/process-stamps";
import type { ProcessStampRecord } from "@/types/profile";

function m(id: string, url: string, label?: string): Ii1MediaStep {
  return { id, url, mediaKind: "image", label };
}

function matrix(): Ii1ProcessStamp[] {
  return clampProcessStamps([
    {
      id: "s1",
      label: "Sketch",
      face: m("t1s1", "/t1s1.png", "Object"),
      options: [
        m("t1s1", "/t1s1.png", "Object"),
        m("t2s1", "/t2s1.png", "Model"),
        m("t3s1", "/t3s1.png", "Studio"),
      ],
    },
    {
      id: "s2",
      label: "Prototype",
      face: m("t1s2", "/t1s2.png", "Object"),
      options: [
        m("t1s2", "/t1s2.png", "Object"),
        m("t2s2", "/t2s2.png", "Model"),
        // t3 empty at s2
      ],
    },
    {
      id: "s3",
      label: "Finish",
      face: m("t1s3", "/t1s3.png", "Object"),
      options: [
        m("t1s3", "/t1s3.png", "Object"),
        m("t2s3", "/t2s3.png", "Model"),
      ],
    },
    {
      id: "s4",
      label: "Install",
      face: m("t1s4", "/t1s4.png", "Object"),
      options: [m("t1s4", "/t1s4.png", "Object")],
    },
  ]);
}

describe("II.I process matrix (3T × 20S)", () => {
  it("reads type count and labels from option tracks", () => {
    const stamps = matrix();
    expect(processTypeCount(stamps)).toBe(3);
    expect(processTypeLabel(stamps, 0)).toBe("Object");
    expect(processTypeLabel(stamps, 1)).toBe("Model");
    expect(processTypeLabel(stamps, 2)).toBe("Studio");
    expect(showProcessBoard(stamps)).toBe(true);
    expect(showProcessMatrix(stamps)).toBe(true);
  });

  it("shows matrix chrome for a single-stamp teaser but not full board scrub", () => {
    const teaser = clampProcessStamps([
      {
        id: "s1",
        face: m("t1s1", "/t1s1.png"),
        options: [m("t1s1", "/t1s1.png")],
      },
    ]);
    expect(showProcessMatrix(teaser)).toBe(true);
    expect(showProcessBoard(teaser)).toBe(false);
  });

  it("keeps step when switching type when cell is filled", () => {
    const stamps = matrix();
    const at = resolveProcessCursor(stamps, 2, 1);
    expect(at?.step).toBe(2);
    expect(at?.type).toBe(1);
    expect(at?.media.url).toBe("/t2s3.png");
  });

  it("skips empty cells toward nearest filled on that type", () => {
    const stamps = matrix();
    // t3 only filled at s1; ask for t3 at s3 → land on s1
    const at = resolveProcessCursor(stamps, 2, 2);
    expect(at?.type).toBe(2);
    expect(at?.step).toBe(0);
    expect(at?.media.url).toBe("/t3s1.png");
  });

  it("plays only filled steps on the active type", () => {
    const stamps = matrix();
    expect(filledStepIndicesOnType(stamps, 1)).toEqual([0, 1, 2]);
    expect(nextFilledStepOnType(stamps, 1, 1, 1, true)).toBe(2);
    expect(nextFilledStepOnType(stamps, 1, 2, 1, true)).toBe(0);
    expect(nextFilledStepOnType(stamps, 0, 3, 1, false)).toBeNull();
    expect(cellAt(stamps, 3, 1)).toBeNull();
  });

  it("uses latest filled t1 cell as primary face", () => {
    const stamps = matrix();
    expect(primaryProcessFace(stamps)?.url).toBe("/t1s4.png");
  });

  it("does not fall back to another lane when the requested T is empty", () => {
    const stamps = matrix();
    expect(resolveProcessCursor(stamps, 2, 1)).not.toBeNull();
    const sparseLane: Ii1ProcessStamp[] = [
      {
        id: "s1",
        face: m("t1s1", "/t1s1.png"),
        options: [
          m("t1s1", "/t1s1.png"),
          { id: "empty", url: "", mediaKind: "image" },
          m("t3s1", "/t3s1.png"),
        ],
      },
    ];
    expect(processTypeCount(sparseLane)).toBe(3);
    expect(resolveProcessCursor(sparseLane, 0, 1)).toBeNull();
    expect(resolveProcessCursor(sparseLane, 0, 2)?.media.url).toBe("/t3s1.png");
    expect(resolveProcessCursor(sparseLane, 0, 0)?.media.url).toBe("/t1s1.png");
  });

  it("defaults the Time Machine cursor to the latest filled moment on a track", () => {
    const stamps = matrix();
    expect(latestFilledStepOnType(stamps, 0)).toBe(3);
    expect(latestFilledStepOnType(stamps, 1)).toBe(2);
    expect(latestFilledStepOnType(stamps, 2)).toBe(0);
  });

  it("clamps to 3 types and 20 steps", () => {
    const fat: Ii1ProcessStamp[] = Array.from({ length: 25 }, (_, i) => ({
      id: `s${i}`,
      face: m(`f${i}`, `/f${i}.png`),
      options: [
        m(`a${i}`, `/a${i}.png`, "A"),
        m(`b${i}`, `/b${i}.png`, "B"),
        m(`c${i}`, `/c${i}.png`, "C"),
        m(`d${i}`, `/d${i}.png`, "D"),
      ],
    }));
    const clamped = clampProcessStamps(fat);
    expect(clamped).toHaveLength(20);
    expect(clamped[0]?.options).toHaveLength(3);
  });

  it("keeps sparse Y cells on their sort_order type index", () => {
    const records: ProcessStampRecord[] = [
      {
        id: "s0",
        label: "START",
        sortOrder: 0,
        faceMediaUrl: "/t1.png",
        options: [
          { id: "o0", label: "Object", mediaUrl: "/t1.png", sortOrder: 0 },
          { id: "o1", label: "Model", mediaUrl: "/t2-only.png", sortOrder: 1 },
        ],
      },
      {
        id: "s1",
        label: "STEP 2",
        sortOrder: 1,
        faceMediaUrl: "/cover.png",
        options: [{ id: "o2", label: "Model", mediaUrl: "/t2-step2.png", sortOrder: 1 }],
      },
    ];
    const process = processStampsToIi1("m1", records, {
      url: "/cover.png",
      mediaKind: "image",
      label: "COVER",
    });
    expect(processTypeCount(process)).toBe(2);
    expect(highestFilledTypeIndex(process)).toBe(1);
    expect(cellAt(process, 1, 0)).toBeNull();
    expect(cellAt(process, 1, 1)?.url).toBe("/t2-step2.png");
    expect(processTypeLabel(process, 1)).toBe("Model");
    expect(filledStepIndicesOnType(process, 1)).toEqual([0, 1]);
    expect(dbProcessTypeCount(records)).toBe(2);
  });

  it("Look 3 filmstrip never fills empty cells from face or post cover", () => {
    const records: ProcessStampRecord[] = [
      {
        id: "s0",
        label: "S1",
        sortOrder: 0,
        faceMediaUrl: "/face-s0.png",
        options: [
          { id: "o0", label: "T1", mediaUrl: "/face-s0.png", sortOrder: 0 },
          { id: "o1", label: "T2", mediaUrl: "/t2-s0.png", sortOrder: 1 },
        ],
      },
      {
        id: "s1",
        label: "S2",
        sortOrder: 1,
        // No faceMediaUrl: must not borrow moment main into empty T1 / T3.
        options: [{ id: "o2", label: "T2", mediaUrl: "/t2-s1-only.png", sortOrder: 1 }],
      },
      {
        id: "s2",
        label: "S3",
        sortOrder: 2,
        faceMediaUrl: "/face-s2.png",
        options: [{ id: "o3", label: "T1", mediaUrl: "/face-s2.png", sortOrder: 0 }],
      },
    ];
    const process = processStampsToIi1("m1", records, {
      url: "/POST-COVER.png",
      mediaKind: "image",
      label: "COVER",
    });
    const strip = processFilmstripUrls(process, 3);
    // Lane rows × steps
    expect(strip).toEqual([
      ["/face-s0.png", null, "/face-s2.png"],
      ["/t2-s0.png", "/t2-s1-only.png", null],
      [null, null, null],
    ]);
    // No vertical repetition of cover or face into holes
    expect(strip.flat().filter((u) => u === "/POST-COVER.png")).toHaveLength(0);
    expect(strip[0]![1]).toBeNull();
    expect(strip[1]![2]).toBeNull();
    expect(process[1]?.face.url).toBe("");
  });

  it("parses typeIndex on drafts for X append on a Y track", () => {
    const drafts = parseProcessDrafts([
      { label: "STEP 2", typeIndex: 2, faceMediaUrl: "https://cdn/x.png" },
    ]);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.typeIndex).toBe(2);
    expect(drafts[0]?.label).toBe("STEP 2");
  });

  it("computes last and next S on a T lane (append to last of that T)", () => {
    const records: ProcessStampRecord[] = [
      {
        id: "a",
        label: "S1",
        sortOrder: 0,
        faceMediaUrl: "/t1s1.png",
        options: [
          { id: "o0", label: "T1", mediaUrl: "/t1s1.png", sortOrder: 0 },
          { id: "o1", label: "T2", mediaUrl: "/t2s1.png", sortOrder: 1 },
        ],
      },
      {
        id: "b",
        label: "S2",
        sortOrder: 1,
        faceMediaUrl: "/t1s2.png",
        options: [{ id: "o2", label: "T1", mediaUrl: "/t1s2.png", sortOrder: 0 }],
      },
      {
        id: "c",
        label: "S3",
        sortOrder: 2,
        faceMediaUrl: "/t1s3.png",
        options: [{ id: "o3", label: "T1", mediaUrl: "/t1s3.png", sortOrder: 0 }],
      },
    ];
    expect(dbLastFilledStepOnType(records, 0)).toBe(2);
    expect(dbNextStepOnType(records, 0)).toBe(3);
    expect(dbLastFilledStepOnType(records, 1)).toBe(0);
    expect(dbNextStepOnType(records, 1)).toBe(1);
    expect(dbLastFilledStepOnType(records, 2)).toBe(-1);
    expect(dbNextStepOnType(records, 2)).toBe(0);
  });

  it("detects filled vs empty cells anywhere in the sparse board", () => {
    const records: ProcessStampRecord[] = [
      {
        id: "a",
        label: "S1",
        sortOrder: 0,
        faceMediaUrl: "/t1s1.png",
        options: [
          { id: "o0", label: "T1", mediaUrl: "/t1s1.png", sortOrder: 0 },
          { id: "o1", label: "T2", mediaUrl: "/t2s1.png", sortOrder: 1 },
        ],
      },
      {
        id: "b",
        label: "S2",
        sortOrder: 1,
        faceMediaUrl: "/t1s2.png",
        options: [{ id: "o2", label: "T1", mediaUrl: "/t1s2.png", sortOrder: 0 }],
      },
      {
        id: "c",
        label: "S3",
        sortOrder: 2,
        faceMediaUrl: "/t1s3.png",
        options: [{ id: "o3", label: "T1", mediaUrl: "/t1s3.png", sortOrder: 0 }],
      },
    ];
    expect(dbCellFilled(records, 0, 0)).toBe(true);
    expect(dbCellFilled(records, 0, 1)).toBe(true);
    expect(dbCellFilled(records, 1, 0)).toBe(true);
    expect(dbCellFilled(records, 1, 1)).toBe(false);
    expect(dbCellFilled(records, 2, 1)).toBe(false);
    expect(dbCellFilled(records, 2, 0)).toBe(true);
    expect(dbCellFilled(records, 99, 0)).toBe(false);
  });

  it("treats face-only stamp as T1 filled when options are empty", () => {
    const records: ProcessStampRecord[] = [
      {
        id: "solo",
        label: "S1",
        sortOrder: 0,
        faceMediaUrl: "/face.png",
        options: [],
      },
    ];
    expect(dbCellFilled(records, 0, 0)).toBe(true);
    expect(dbCellFilled(records, 0, 1)).toBe(false);
  });

  it("does not clone face across typeLabels in parse+draft options (T1 only)", () => {
    const drafts = parseProcessDrafts([
      { label: "STEP", faceMediaUrl: "/a.png", typeLabels: ["A", "B", "C"] },
    ]);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.typeLabels).toEqual(["A", "B", "C"]);
    expect(drafts[0]?.options).toEqual([]);
  });

  it("does not prepend demo posts when the real feed has moments", () => {
    const real: PortfolioFeedMoment = {
      id: "real-1",
      kind: "media",
      mediaUrl: "https://cdn/real.png",
      createdAt: "2026-08-01T00:00:00.000Z",
      author: { handle: "maker", displayName: "Maker" },
    };
    const posts = momentsToIi1Posts([real], { prependDemo: true });
    expect(posts.some((p) => p.id.startsWith("ii1-demo-"))).toBe(false);
    expect(posts.map((p) => p.id)).toEqual(["real-1"]);
  });

  it("copies tagged people onto the feed post (credits, not lanes)", () => {
    const real: PortfolioFeedMoment = {
      id: "real-1",
      kind: "media",
      mediaUrl: "https://cdn/real.png",
      createdAt: "2026-08-01T00:00:00.000Z",
      caption: "process",
      author: { handle: "maker", displayName: "Maker" },
      taggedPeople: [{ userId: "u2", handle: "friend", displayName: "Friend" }],
    };
    const posts = momentsToIi1Posts([real], { prependDemo: true });
    expect(posts[0]?.taggedPeople).toEqual([
      { userId: "u2", handle: "friend", displayName: "Friend" },
    ]);
  });

  it("allows demos only when the mapped feed is empty", () => {
    expect(momentsToIi1Posts([], { prependDemo: true })).toEqual(II1_DEMO_POSTS);
    expect(momentsToIi1Posts([], { includeDemoWhenEmpty: true })).toEqual(II1_DEMO_POSTS);
    expect(momentsToIi1Posts([], {})).toEqual([]);
  });
});
