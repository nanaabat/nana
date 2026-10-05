import { warmChronicleMeshes } from "@/lib/chronicle/chronicle-mesh-cache";

/**
 * Amazon-style warm stack for vault / Chronicle / Session:
 * client speculative fetch (+/- N) + browser HTTP cache on path-stable preview URLs.
 * Edge TTL lives on the preview routes; this module only warms the client window.
 */

export type WarmManifestEntry = {
  id: string;
  previewUrl?: string | null;
  /** Display-mesh URLs. Parsed once and shared by Moments and Seals. */
  modelUrls?: Array<string | null | undefined> | null;
};

type ManifestRecord = {
  savedAt: number;
  payload: unknown;
};

const memoryManifest = new Map<string, ManifestRecord>();
const inFlightBytes = new Map<string, Promise<void>>();

const DEFAULT_RADIUS = 4;
const DEFAULT_CONCURRENCY = 3;
const MANIFEST_TTL_MS = 5 * 60_000;

function sessionKey(scope: string): string {
  return `esi_warm_manifest:${scope}`;
}

export function warmManifestScope(parts: {
  kind: string;
  projectId: string;
  branch?: string | null;
  mode?: string | null;
}): string {
  return [parts.kind, parts.projectId, parts.branch || "main", parts.mode || "moments"].join(":");
}

/** Cache tip-first frame/seal JSON for back-nav and soft remounts. */
export function setWarmManifest(scope: string, payload: unknown): void {
  const record: ManifestRecord = { savedAt: Date.now(), payload };
  memoryManifest.set(scope, record);
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(sessionKey(scope), JSON.stringify(record));
  } catch {
    /* quota / private mode */
  }
}

export function getWarmManifest<T>(scope: string, maxAgeMs = MANIFEST_TTL_MS): T | null {
  const mem = memoryManifest.get(scope);
  if (mem && Date.now() - mem.savedAt <= maxAgeMs) {
    return mem.payload as T;
  }
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(sessionKey(scope));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ManifestRecord;
    if (!parsed?.savedAt || Date.now() - parsed.savedAt > maxAgeMs) return null;
    memoryManifest.set(scope, parsed);
    return parsed.payload as T;
  } catch {
    return null;
  }
}

/** Decode a still into the browser image cache so a later <img> does not start blank. */
function warmImageElement(url: string): Promise<void> {
  if (typeof Image === "undefined") return Promise.resolve();
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = "async";
    const done = () => resolve();
    img.onload = () => {
      if (typeof img.decode === "function") void img.decode().then(done).catch(done);
      else done();
    };
    img.onerror = done;
    img.src = url;
  });
}

/** Fire-and-forget GET so the browser HTTP cache holds the bytes. */
export function warmUrl(url: string | null | undefined): Promise<void> {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed || typeof fetch === "undefined") return Promise.resolve();
  const existing = inFlightBytes.get(trimmed);
  if (existing) return existing;

  const work = (async () => {
    const decoded = warmImageElement(trimmed);
    try {
      await fetch(trimmed, {
        method: "GET",
        credentials: "include",
        cache: "force-cache",
        mode: "cors",
      });
    } catch {
      /* offline / opaque CORS. The image element above still fills the cache when it can. */
    } finally {
      await decoded;
      inFlightBytes.delete(trimmed);
    }
  })();

  inFlightBytes.set(trimmed, work);
  return work;
}

export async function warmUrls(
  urls: Array<string | null | undefined>,
  opts?: { concurrency?: number },
): Promise<void> {
  const unique = [...new Set(urls.map((u) => (typeof u === "string" ? u.trim() : "")).filter(Boolean))];
  if (unique.length === 0) return;
  const concurrency = Math.max(1, opts?.concurrency ?? DEFAULT_CONCURRENCY);
  let cursor = 0;
  async function worker() {
    while (cursor < unique.length) {
      const i = cursor++;
      await warmUrl(unique[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, () => worker()));
}

/** Speculative warm for active index +/- radius (Amazon player / HLS hint window). */
export function warmAround(
  entries: WarmManifestEntry[],
  index: number,
  opts?: { radius?: number; concurrency?: number },
): void {
  if (entries.length === 0) return;
  const radius = opts?.radius ?? DEFAULT_RADIUS;
  const safe = Math.max(0, Math.min(index, entries.length - 1));
  const urls: string[] = [];
  const models: string[] = [];
  for (let i = Math.max(0, safe - radius); i <= Math.min(entries.length - 1, safe + radius); i++) {
    const url = entries[i]?.previewUrl;
    if (url) urls.push(url);
    for (const model of entries[i]?.modelUrls ?? []) {
      if (model) models.push(model);
    }
  }
  void warmUrls(urls, { concurrency: opts?.concurrency });
  warmChronicleMeshes(models);
}

/** Span of moments that led to a seal tip (exclusive previous tip → inclusive tip). */
export function momentSpanLeadingToTip<T extends { isSealTip?: boolean }>(
  frames: T[],
  tipIndex: number,
): T[] {
  if (tipIndex < 0 || tipIndex >= frames.length) return [];
  let start = 0;
  for (let i = tipIndex - 1; i >= 0; i--) {
    if (frames[i]?.isSealTip) {
      start = i + 1;
      break;
    }
  }
  return frames.slice(start, tipIndex + 1);
}
