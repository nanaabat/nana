import { parseOooDisplayMesh, type OooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";

const meshCache = new Map<string, OooDisplayMesh>();
const inflight = new Map<string, Promise<OooDisplayMesh | null>>();

function remember(url: string, mesh: OooDisplayMesh) {
  if (meshCache.size > 80) {
    const oldest = meshCache.keys().next().value;
    if (oldest) meshCache.delete(oldest);
  }
  meshCache.set(url, mesh);
}

/** Already parsed display mesh, if this viewport has loaded it before. */
export function peekChronicleMesh(url: string): OooDisplayMesh | null {
  return meshCache.get(url) ?? null;
}

/** Fetch once, parse once, then every Moment and Seal orbit reads the same bytes. */
export function loadChronicleMesh(url: string): Promise<OooDisplayMesh | null> {
  const hit = meshCache.get(url);
  if (hit) return Promise.resolve(hit);
  const pending = inflight.get(url);
  if (pending) return pending;

  const work = (async (): Promise<OooDisplayMesh | null> => {
    try {
      const res = await fetch(url, { credentials: "include", cache: "force-cache" });
      if (!res.ok) return null;
      const parsed = parseOooDisplayMesh(new Uint8Array(await res.arrayBuffer()));
      if (!parsed) return null;
      remember(url, parsed);
      return parsed;
    } catch {
      return null;
    } finally {
      inflight.delete(url);
    }
  })();

  inflight.set(url, work);
  return work;
}

/** Start parsing display meshes before the viewport asks for them. */
export function warmChronicleMeshes(urls: Array<string | null | undefined>): void {
  for (const url of urls) {
    const trimmed = typeof url === "string" ? url.trim() : "";
    if (!trimmed || meshCache.has(trimmed) || inflight.has(trimmed)) continue;
    void loadChronicleMesh(trimmed);
  }
}
