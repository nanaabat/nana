import type { ChronicleMeshBounds } from "@/lib/chronicle/chronicle-orbit-memory";
import { parseOooDisplayMesh, type OooDisplayMesh } from "@/lib/chronicle/ooo-display-mesh";

const meshCache = new Map<string, OooDisplayMesh>();
const boundsCache = new Map<string, ChronicleMeshBounds>();
const inflight = new Map<string, Promise<OooDisplayMesh | null>>();

export function chronicleMeshBounds(positions: Float32Array): ChronicleMeshBounds {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i + 2 < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const v = positions[i + axis]!;
      if (v < min[axis]!) min[axis] = v;
      if (v > max[axis]!) max[axis] = v;
    }
  }
  return { min, max };
}

function remember(url: string, mesh: OooDisplayMesh) {
  if (meshCache.size > 80) {
    const oldest = meshCache.keys().next().value;
    if (oldest) meshCache.delete(oldest);
  }
  meshCache.set(url, mesh);
  if (!boundsCache.has(url)) boundsCache.set(url, chronicleMeshBounds(mesh.positions));
}

/** Bounds outlive the mesh cache, so the timeline frame still knows a shape it evicted. */
export function peekChronicleMeshBounds(url: string): ChronicleMeshBounds | null {
  return boundsCache.get(url) ?? null;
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
