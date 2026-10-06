/**
 * Intent-based Chronicle prefetch (hover / idle / adjacent).
 * Shares WarmCache + in-flight promises so Studio, Vault desk, and public
 * embeds paint Instant-on-click without a second network round-trip.
 */

import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  getWarmManifest,
  setWarmManifest,
  warmAround,
  warmManifestScope,
} from "@/lib/media/warm-cache";

export type ProjectChroniclePayload = {
  frames: PublicChronicleFrame[];
  branches: string[];
};

const inflight = new Map<string, Promise<ProjectChroniclePayload | null>>();

export function vaultChronicleWarmScope(projectId: string, branch = "main"): string {
  return warmManifestScope({
    kind: "vault-chronicle",
    projectId,
    branch,
  });
}

export function publicChronicleWarmScope(projectId: string, branch = "main"): string {
  return warmManifestScope({
    kind: "public-chronicle",
    projectId,
    branch,
  });
}

function frameModelUrls(frame: PublicChronicleFrame): string[] {
  if (frame.modelRefs?.length) {
    return frame.modelRefs.map((ref) => ref.url).filter((url) => Boolean(url));
  }
  return frame.modelUrl ? [frame.modelUrl] : [];
}

/** Decode stills and display meshes for the scrub window before the viewport asks. */
export function warmChronicleWindow(frames: PublicChronicleFrame[], index: number): void {
  if (frames.length === 0) return;
  const radius = frames.length <= 16 ? frames.length : 8;
  warmAround(
    frames.map((frame) => ({
      id: frame.oooEventId ?? frame.stateId,
      previewUrl: frame.previewUrl,
      modelUrls: frameModelUrls(frame),
    })),
    index,
    { radius },
  );
}

function warmTipFrames(frames: PublicChronicleFrame[]) {
  warmChronicleWindow(frames, frames.length - 1);
}

function cacheKey(url: string): string {
  return url;
}

/**
 * Prefetch authenticated `/api/projects/:id/chronicle`.
 * Returns cached frames immediately when WarmCache is warm; always soft-refreshes
 * when `force` is set. Concurrent callers share one in-flight promise.
 */
export async function prefetchProjectChronicle(
  projectId: string,
  opts?: {
    branch?: string | null;
    force?: boolean;
    /** When true, skip network if WarmCache already has frames. */
    cacheOnlyMiss?: boolean;
  },
): Promise<ProjectChroniclePayload | null> {
  const id = projectId.trim();
  if (!id) return null;
  const branch = opts?.branch?.trim() || "main";
  const scope = vaultChronicleWarmScope(id, branch);
  const cached = getWarmManifest<ProjectChroniclePayload>(scope);
  if (cached?.frames?.length) {
    warmTipFrames(cached.frames);
    if (opts?.cacheOnlyMiss && !opts.force) return cached;
  } else if (opts?.cacheOnlyMiss) {
    return null;
  }

  const qs = branch !== "main" ? `?branch=${encodeURIComponent(branch)}` : "";
  const url = `/api/projects/${encodeURIComponent(id)}/chronicle${qs}`;
  const key = cacheKey(url);
  const existing = inflight.get(key);
  if (existing && !opts?.force) return existing;

  const work = (async (): Promise<ProjectChroniclePayload | null> => {
    try {
      const res = await fetch(url, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) return cached?.frames?.length ? cached : null;
      const json = (await res.json()) as {
        frames?: PublicChronicleFrame[];
        branches?: string[];
      };
      const frames = Array.isArray(json.frames) ? json.frames : [];
      const branches = json.branches?.length ? json.branches : ["main"];
      const payload: ProjectChroniclePayload = { frames, branches };
      setWarmManifest(scope, payload);
      warmTipFrames(frames);
      return payload;
    } catch {
      return cached?.frames?.length ? cached : null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, work);
  return work;
}

/** Prefetch public vault chronicle (no credentials required). */
export async function prefetchPublicChronicle(
  projectId: string,
  opts?: { branch?: string | null; force?: boolean; cacheOnlyMiss?: boolean },
): Promise<ProjectChroniclePayload | null> {
  const id = projectId.trim();
  if (!id) return null;
  const branch = opts?.branch?.trim() || "main";
  const scope = publicChronicleWarmScope(id, branch);
  const cached = getWarmManifest<ProjectChroniclePayload>(scope);
  if (cached?.frames?.length) {
    warmTipFrames(cached.frames);
    if (opts?.cacheOnlyMiss && !opts.force) return cached;
  } else if (opts?.cacheOnlyMiss) {
    return null;
  }

  const qs = branch !== "main" ? `?branch=${encodeURIComponent(branch)}` : "";
  const url = `/api/public/projects/${encodeURIComponent(id)}/chronicle${qs}`;
  const key = cacheKey(`public:${url}`);
  const existing = inflight.get(key);
  if (existing && !opts?.force) return existing;

  const work = (async (): Promise<ProjectChroniclePayload | null> => {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) return cached?.frames?.length ? cached : null;
      const json = (await res.json()) as {
        frames?: PublicChronicleFrame[];
        branches?: string[];
      };
      const frames = Array.isArray(json.frames) ? json.frames : [];
      const branches = json.branches?.length ? json.branches : ["main"];
      const payload: ProjectChroniclePayload = { frames, branches };
      setWarmManifest(scope, payload);
      warmTipFrames(frames);
      return payload;
    } catch {
      return cached?.frames?.length ? cached : null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, work);
  return work;
}

/** Read WarmCache without network. */
export function readCachedProjectChronicle(
  projectId: string,
  branch = "main",
): ProjectChroniclePayload | null {
  return getWarmManifest<ProjectChroniclePayload>(vaultChronicleWarmScope(projectId, branch));
}

export function readCachedPublicChronicle(
  projectId: string,
  branch = "main",
): ProjectChroniclePayload | null {
  return getWarmManifest<ProjectChroniclePayload>(publicChronicleWarmScope(projectId, branch));
}

/** Schedule idle work (Instagram tab warm). Returns cancel fn. */
export function scheduleChronicleIdle(fn: () => void, timeoutMs = 1800): () => void {
  if (typeof window === "undefined") return () => {};
  const ric =
    typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback.bind(window)
      : null;
  if (ric) {
    const id = ric(() => fn(), { timeout: timeoutMs });
    return () => {
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(id);
      }
    };
  }
  const t = window.setTimeout(fn, Math.min(400, timeoutMs));
  return () => window.clearTimeout(t);
}
