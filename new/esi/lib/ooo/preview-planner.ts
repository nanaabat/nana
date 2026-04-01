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

const THREE_D_EXT = new Set(["obj", "fbx", "3dm", "rvt"]);
const TWO_D_EXT = new Set(["dwg", "dxf", "pdf", "ai", "indd"]);
const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "webp", "tif", "tiff", "bmp", "gif", "psd"]);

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
        : "Queued for desktop/server deterministic preview generation.",
    },
  };
}
