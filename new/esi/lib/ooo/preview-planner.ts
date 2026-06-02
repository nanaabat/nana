import type { StateLaneKey } from "@/types/state";

type PreviewClass = "2d" | "3d" | "image" | "unknown";

export interface PreviewPlan {
  source_ext: string | null;
  source_mime_type: string | null;
  lane_key: StateLaneKey | null;
  preview_class: PreviewClass;
  status: "pending" | "ready" | "degraded";
  generator_targets: string[];
  manifest: Record<string, unknown>;
}

/** Declared 3D lane — includes proprietary formats that still need a licensed converter on the server. */
const THREE_D_EXT = new Set([
  "obj",
  "fbx",
  "stl",
  "glb",
  "gltf",
  "dae",
  "blend",
  "3dm",
  "rvt",
  "step",
  "stp",
  "iges",
  "igs",
  "skp",
  "ifc",
  "x_t",
  "x_b",
  "3ds",
  "max",
]);
const TWO_D_EXT = new Set(["dwg", "dxf", "pdf", "ai", "indd"]);
const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "webp", "tif", "tiff", "bmp", "gif", "psd"]);

/** Mesh formats the headless preview worker can rasterize today via Blender (+ ImageMagick for PDF). */
export const WORKER_BLENDER_MESH_EXTS = new Set(["obj", "fbx", "stl", "glb", "gltf", "dae"]);

export function isWorkerBlenderMeshExt(ext: string | null | undefined): boolean {
  const e = String(ext || "")
    .toLowerCase()
    .trim();
  return Boolean(e) && WORKER_BLENDER_MESH_EXTS.has(e);
}

export function isWorkerPdfExt(ext: string | null | undefined): boolean {
  return String(ext || "").toLowerCase().trim() === "pdf";
}

function semanticUnitsScaffold(ext: string | null, previewClass: PreviewClass): Record<string, unknown> | null {
  if (previewClass !== "3d") return null;
  const e = String(ext || "").toLowerCase();
  return {
    contract_version: "v0",
    status: "scaffold",
    source_ext: e || null,
    extractor: e === "3dm" ? "rhino-semantic-adapter" : "generic-3d-semantic-adapter",
    units: null,
    bbox: null,
    object_units: [],
    note:
      e === "3dm"
        ? "3dm semantic units scaffold enabled; adapter should populate stable object IDs, transforms, and bbox."
        : "3D semantic units scaffold enabled; adapter output can populate semantic object units.",
  };
}

export function extensionOfFilename(name: string): string | null {
  const n = String(name || "").trim().toLowerCase();
  const i = n.lastIndexOf(".");
  if (i < 0 || i === n.length - 1) return null;
  return n.slice(i + 1);
}

export function buildPreviewPlan(input: {
  filename: string;
  mimeType?: string | null;
  laneKey?: StateLaneKey | null;
  sourceHash?: string | null;
}): PreviewPlan {
  const ext = extensionOfFilename(input.filename);
  const mime = input.mimeType?.trim() || null;
  const lane = input.laneKey ?? null;
  const sourceHash = input.sourceHash?.trim() || null;

  const isImageMime = Boolean(mime && mime.startsWith("image/"));
  const isPdfMime = mime === "application/pdf";
  const isPreviewInline = isImageMime || isPdfMime || (ext ? IMAGE_EXT.has(ext) : false);

  let previewClass: PreviewClass = "unknown";
  if (ext && THREE_D_EXT.has(ext)) previewClass = "3d";
  else if (ext && TWO_D_EXT.has(ext)) previewClass = "2d";
  else if (isImageMime || (ext && IMAGE_EXT.has(ext))) previewClass = "image";

  const baseManifest: Record<string, unknown> = {
    schema_version: 1,
    source_file: input.filename,
    source_hash: sourceHash,
    lane_key: lane,
    preview_class: previewClass,
    /** Stable ID for worker/desktop so compare framing can be attributed across states. */
    camera_recipe_id:
      previewClass === "3d"
        ? "blender-eevee-viewset-v1"
        : previewClass === "2d"
          ? "pdf-imagemagick-sheet-v1"
          : previewClass === "image"
            ? "passthrough-raster-v1"
            : null,
    deterministic_camera: previewClass === "3d" || previewClass === "2d",
    views:
      previewClass === "3d"
        ? ["front", "side", "top", "perspective"]
        : previewClass === "2d"
          ? ["sheet-fit"]
          : ["default"],
    semantic_units: semanticUnitsScaffold(ext, previewClass),
  };

  if (isPreviewInline) {
    return {
      source_ext: ext,
      source_mime_type: mime,
      lane_key: lane,
      preview_class: previewClass,
      status: "ready",
      generator_targets: ["desktop-inline"],
      manifest: {
        ...baseManifest,
        generator: "desktop-inline",
        note: "Primary file is already browser-previewable; no heavy rendering required.",
      },
    };
  }

  const targets =
    previewClass === "3d" || previewClass === "2d"
      ? ["desktop-native", "server-worker"]
      : ["server-worker"];
  const degraded = previewClass === "unknown";

  return {
    source_ext: ext,
    source_mime_type: mime,
    lane_key: lane,
    preview_class: previewClass,
    status: degraded ? "degraded" : "pending",
    generator_targets: targets,
    manifest: {
      ...baseManifest,
      generator: degraded ? "none" : "queued",
      note: degraded
        ? "Unsupported format for deterministic preview generation yet."
        : "Queued for deterministic preview where a worker adapter exists; proprietary CAD may use a stub until a converter (ODA / Autodesk / vendor API) is wired in.",
    },
  };
}
