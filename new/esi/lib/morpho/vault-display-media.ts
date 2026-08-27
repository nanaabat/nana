/** Resolve manual visual "in" media for vault cards (pins + feed). Never Echo. */

import type { MomentMediaKind, ProcessStampRecord, ProfileMoment } from "@/types/profile";

export type VaultDisplayMediaSource = "cover" | "moment" | "none";

export type VaultDisplayMedia = {
  /** Raw storage ref or absolute URL (not yet proxy-resolved). */
  url?: string;
  kind?: MomentMediaKind;
  source: VaultDisplayMediaSource;
  fromMomentId?: string;
};

export type VaultLinkedMomentMedia = {
  id: string;
  mediaUrl?: string | null;
  mediaKind?: MomentMediaKind | null;
  mediaSlides?: Array<{ url?: string | null; mediaKind?: MomentMediaKind | null }> | null;
  processStamps?: ProcessStampRecord[] | null;
};

function trimUrl(v: string | null | undefined): string {
  return typeof v === "string" ? v.trim() : "";
}

function momentCandidate(m: VaultLinkedMomentMedia): {
  url: string;
  kind: MomentMediaKind;
  preferVideo: boolean;
} | null {
  // Prefer process face for portfolio-grade stills / roundabout entry.
  for (const stamp of m.processStamps ?? []) {
    const face = trimUrl(stamp.faceMediaUrl);
    if (face) {
      const kind: MomentMediaKind = stamp.faceMediaKind === "video" ? "video" : "photo";
      return { url: face, kind, preferVideo: kind === "video" };
    }
    for (const opt of stamp.options ?? []) {
      const optUrl = trimUrl(opt.mediaUrl);
      if (!optUrl) continue;
      const kind: MomentMediaKind = opt.mediaKind === "video" ? "video" : "photo";
      return { url: optUrl, kind, preferVideo: kind === "video" };
    }
  }

  const main = trimUrl(m.mediaUrl);
  if (main) {
    const kind: MomentMediaKind = m.mediaKind === "video" ? "video" : "photo";
    return { url: main, kind, preferVideo: kind === "video" };
  }

  for (const slide of m.mediaSlides ?? []) {
    const slideUrl = trimUrl(slide?.url);
    if (!slideUrl) continue;
    const kind: MomentMediaKind = slide.mediaKind === "video" ? "video" : "photo";
    return { url: slideUrl, kind, preferVideo: kind === "video" };
  }

  return null;
}

/** Score linked moments: visual first, then video preference, then recency. */
export function scoreVaultLinkedMoment(m: VaultLinkedMomentMedia & { createdAt?: string }): number {
  const cand = momentCandidate(m);
  if (!cand) return -1;
  const videoBoost = cand.preferVideo ? 1_000 : 0;
  const ts = m.createdAt ? Date.parse(m.createdAt) / 1e13 : 0;
  return 10_000 + videoBoost + ts;
}

/**
 * Hybrid resolver (manual only):
 * 1. Owner vault cover
 * 2. Best linked public moment media
 * 3. None (empty plate; never Echo)
 */
export function resolveVaultDisplayMedia(input: {
  coverMediaUrl?: string | null;
  coverMediaKind?: MomentMediaKind | null;
  linkedMoment?: VaultLinkedMomentMedia | null;
}): VaultDisplayMedia {
  const coverUrl = trimUrl(input.coverMediaUrl);
  if (coverUrl) {
    return {
      url: coverUrl,
      kind: input.coverMediaKind === "video" ? "video" : "photo",
      source: "cover",
    };
  }

  const linked = input.linkedMoment;
  if (linked) {
    const cand = momentCandidate(linked);
    if (cand) {
      return {
        url: cand.url,
        kind: cand.kind,
        source: "moment",
        fromMomentId: linked.id,
      };
    }
  }

  return { source: "none" };
}

/** Pick the best vault-linked moment from a list (one per project already filtered). */
export function pickBestVaultLinkedMoment(
  moments: Array<VaultLinkedMomentMedia & { createdAt?: string }>,
): VaultLinkedMomentMedia | null {
  let best: (VaultLinkedMomentMedia & { createdAt?: string }) | null = null;
  let bestScore = -1;
  for (const m of moments) {
    const score = scoreVaultLinkedMoment(m);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return bestScore >= 0 ? best : null;
}

/** Map profile moments by project_id for batch enrichment. */
export function indexMomentsByProjectId(
  moments: ProfileMoment[],
): Map<string, ProfileMoment[]> {
  const map = new Map<string, ProfileMoment[]>();
  for (const m of moments) {
    const projectId = m.projectId?.trim();
    if (!projectId) continue;
    if (m.archivedAt) continue;
    // Synthetic vault cards are not source media.
    if (m.id.startsWith("public-project-") || m.id.startsWith("project-")) continue;
    const list = map.get(projectId) ?? [];
    list.push(m);
    map.set(projectId, list);
  }
  return map;
}

type ProjectDisplayFields = {
  id: string;
  coverMediaUrl?: string | null;
  coverMediaKind?: MomentMediaKind | null;
  displayMediaUrl?: string;
  displayMediaKind?: MomentMediaKind;
  displayMediaSource?: VaultDisplayMediaSource;
};

/**
 * Attach resolved display media (owner cover → linked moment → none).
 * Safe for client + server; pass already-loaded profile moments.
 */
export function enrichProjectsWithVaultDisplayMedia<T extends ProjectDisplayFields>(
  projects: T[],
  moments: ProfileMoment[],
): T[] {
  const byProject = indexMomentsByProjectId(moments);
  return projects.map((p) => {
    const linked = pickBestVaultLinkedMoment(byProject.get(p.id) ?? []);
    const resolved = resolveVaultDisplayMedia({
      coverMediaUrl: p.coverMediaUrl,
      coverMediaKind: p.coverMediaKind,
      linkedMoment: linked,
    });
    return {
      ...p,
      displayMediaUrl: resolved.url,
      displayMediaKind: resolved.kind,
      displayMediaSource: resolved.source,
    };
  });
}
