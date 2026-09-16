/**
 * Verse feed: Seal + Moment trip media from public vault chronicles.
 * Pure helpers stay unit-testable; DB assembly lives in search.ts.
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { resolveMomentMediaRef } from "@/lib/media/moment-media-ref";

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
 * Browser-safe Verse still URL: relative same-origin API paths, s3m:/mm: proxies.
 * Drop expired signed storage URLs that break img tags in the feed.
 */
export function normalizeVerseMediaUrl(url: string | null | undefined): string | null {
  const raw = String(url || "").trim();
  if (!raw || raw === "about:blank") return null;
  const resolved = resolveMomentMediaRef(raw) ?? raw;
  if (/^https?:\/\//i.test(resolved)) {
    try {
      const u = new URL(resolved);
      if (u.pathname.startsWith("/api/")) {
        return `${u.pathname}${u.search}`;
      }
      // Signed Supabase / S3 GET URLs expire; never ship them into Verse cards.
      if (
        /\/storage\/v1\/object\/sign\//i.test(u.pathname) ||
        /[?&](token|X-Amz-Signature|Signature)=/i.test(u.search)
      ) {
        return null;
      }
    } catch {
      return null;
    }
  }
  return resolved;
}

/** Spread public vaults across owners so one active user cannot fill the whole Verse. */
export function diversifyVaultsByOwner<
  T extends { id: string; owner_id?: string | null; owner_handle?: string | null },
>(rows: T[], limit: number, maxPerOwner = 4): T[] {
  const take = Math.min(Math.max(limit, 1), 120);
  const perOwner = Math.min(Math.max(maxPerOwner, 1), 12);
  const counts = new Map<string, number>();
  const preferred: T[] = [];
  const overflow: T[] = [];
  for (const row of rows) {
    const key = String(row.owner_id || row.owner_handle || row.id).toLowerCase();
    const n = counts.get(key) ?? 0;
    if (n < perOwner) {
      preferred.push(row);
      counts.set(key, n + 1);
    } else {
      overflow.push(row);
    }
  }
  const out = [...preferred, ...overflow];
  return out.slice(0, take);
}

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
  const withMedia = frames.filter((f) => {
    const url = normalizeVerseMediaUrl(f.previewUrl);
    return Boolean(url) && (f.previewKind === "image" || f.previewKind === "video");
  });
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
    const url = normalizeVerseMediaUrl(f.previewUrl);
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
            Boolean(normalizeVerseMediaUrl(f.previewUrl)),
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
  const url = normalizeVerseMediaUrl(input.coverUrl);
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
  // The vault's chosen face anchors its post; moments remain beside it.
  if (face) return { primary: face, sides: trip.filter(p => p.mediaUrl !== face.mediaUrl).slice(0, 4) };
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

