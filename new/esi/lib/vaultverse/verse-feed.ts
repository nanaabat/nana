/**
 * Verse feed: Seal + Moment trip media from public vault chronicles.
 * Pure helpers stay unit-testable; DB assembly lives in search.ts.
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

export type VerseMediaKind = "seal" | "moment" | "face";

export type VerseTripPick = {
  mediaKind: VerseMediaKind;
  mediaUrl: string;
  mediaMediaKind: "image" | "video";
  recordId: string | null;
  stateId: string | null;
  createdAt: string;
  label: string;
};

/**
 * Prefer Seal tips with studio/witness stills, then moments that led to them.
 * Skip empty / no-preview frames. Newest seals first.
 */
export function pickVerseTripMedia(
  frames: PublicChronicleFrame[],
  opts?: { maxPerVault?: number; maxMomentsPerSeal?: number },
): VerseTripPick[] {
  const maxPerVault = Math.min(Math.max(opts?.maxPerVault ?? 4, 1), 12);
  const maxMomentsPerSeal = Math.min(Math.max(opts?.maxMomentsPerSeal ?? 2, 0), 6);
  const withMedia = frames.filter(
    (f) =>
      Boolean(String(f.previewUrl || "").trim()) &&
      (f.previewKind === "image" || f.previewKind === "video"),
  );
  if (withMedia.length === 0) return [];

  const byIndex = [...withMedia].sort((a, b) => a.index - b.index);
  const seals = [...byIndex].filter((f) => f.isSealTip).reverse();
  const out: VerseTripPick[] = [];
  const seen = new Set<string>();

  const keyOf = (f: PublicChronicleFrame) =>
    String(f.oooEventId || f.stateId || f.previewUrl || "").trim();

  const push = (f: PublicChronicleFrame, kind: VerseMediaKind) => {
    if (out.length >= maxPerVault) return false;
    const key = keyOf(f);
    if (!key || seen.has(key)) return true;
    const url = String(f.previewUrl || "").trim();
    if (!url) return true;
    seen.add(key);
    out.push({
      mediaKind: kind,
      mediaUrl: url,
      mediaMediaKind: f.previewKind === "video" ? "video" : "image",
      recordId: f.oooEventId ? String(f.oooEventId) : null,
      stateId: f.stateId ? String(f.stateId) : null,
      createdAt: String(f.createdAt || ""),
      label: String(f.label || (kind === "seal" ? "Seal" : "Moment")),
    });
    return out.length < maxPerVault;
  };

  if (seals.length > 0) {
    for (const seal of seals) {
      if (!push(seal, "seal")) break;
      if (maxMomentsPerSeal <= 0) continue;
      const sealIdx = seal.index;
      const trip = byIndex
        .filter(
          (f) =>
            !f.isSealTip &&
            f.index < sealIdx &&
            f.index >= sealIdx - 8 &&
            Boolean(String(f.previewUrl || "").trim()),
        )
        .slice(-maxMomentsPerSeal)
        .reverse();
      for (const m of trip) {
        if (!push(m, "moment")) break;
      }
      if (out.length >= maxPerVault) break;
    }
  } else {
    // No Seal tips marked: still show recent moments with stills (built-world path).
    for (const f of [...byIndex].reverse()) {
      if (!push(f, "moment")) break;
    }
  }

  return out;
}

/** Face-only fallback when a public vault has no Seal/Moment stills yet. */
export function verseFaceFallback(input: {
  coverUrl: string | null | undefined;
  coverMediaKind?: "image" | "video" | null;
  updatedAt?: string | null;
}): VerseTripPick | null {
  const url = String(input.coverUrl || "").trim();
  if (!url) return null;
  return {
    mediaKind: "face",
    mediaUrl: url,
    mediaMediaKind: input.coverMediaKind === "video" ? "video" : "image",
    recordId: null,
    stateId: null,
    createdAt: String(input.updatedAt || new Date().toISOString()),
    label: "Vault",
  };
}

/**
 * One Verse card: big primary still + side Moments/Seals.
 * Prefer Seal tip as primary when trip media exists; face only when no trip.
 */
export function buildVerseTripCard(
  picks: VerseTripPick[],
  face?: VerseTripPick | null,
): { primary: VerseTripPick; sides: VerseTripPick[] } | null {
  const trip = picks.filter((p) => p.mediaKind === "seal" || p.mediaKind === "moment");
  if (trip.length > 0) {
    const sealIdx = trip.findIndex((p) => p.mediaKind === "seal");
    const primary = sealIdx >= 0 ? trip[sealIdx]! : trip[0]!;
    const sides = trip.filter((p) => p !== primary).slice(0, 4);
    return { primary, sides };
  }
  if (face) return { primary: face, sides: [] };
  if (picks[0]) return { primary: picks[0], sides: picks.slice(1, 5) };
  return null;
}

/** Stable post id for React keys + Trace overlay. */
export function versePostId(projectId: string, pick: VerseTripPick): string {
  const tip = pick.recordId || pick.stateId || pick.mediaKind;
  return `${projectId}:${pick.mediaKind}:${tip}`;
}

/** Stable card id for a vault-grouped Verse post. */
export function verseCardId(projectId: string, primary: VerseTripPick): string {
  return `${projectId}:card:${versePostId(projectId, primary)}`;
}
