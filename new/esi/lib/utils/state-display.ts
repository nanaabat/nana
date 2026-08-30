import type { StateFile, StateWithFile } from "@/types/state";

export function getStateTitle(state: StateWithFile): string {
  return state.commit_message?.trim() || state.original_filename || "Untitled state";
}

export function getInlinePreviewFile(state: StateWithFile): StateFile | null {
  const preview = state.files?.find((file) => file.artifact_role === "preview" && file.signed_url);
  if (preview) return preview;
  const primary = state.files?.find((file) => file.artifact_role === "primary" && file.signed_url);
  return primary ?? null;
}

export type ChroniclePreviewFilePick = Pick<
  StateFile,
  "artifact_role" | "storage_path" | "resolved_storage_path" | "mime_type" | "original_filename"
>;

function chroniclePreviewStoragePath(file: ChroniclePreviewFilePick): string {
  return String(file.resolved_storage_path || file.storage_path || "").trim();
}

/** Resolved or inline path that preview-inline can download (not cas:// placeholder). */
export function hasChroniclePreviewStorage(file: ChroniclePreviewFilePick): boolean {
  const path = chroniclePreviewStoragePath(file);
  return Boolean(path) && !path.startsWith("cas://");
}

/** Infer browser preview mime from type column or filename extension. */
export function inferChroniclePreviewMime(file: ChroniclePreviewFilePick): string {
  const mime = String(file.mime_type || "").toLowerCase().trim();
  if (mime && isChronicleInlinePreviewMime(mime)) return mime;
  const name = String(file.original_filename || "").toLowerCase();
  if (/\.(png|apng)$/.test(name)) return "image/png";
  if (/\.(jpe?g|jfif)$/.test(name)) return "image/jpeg";
  if (/\.(gif)$/.test(name)) return "image/gif";
  if (/\.(webp)$/.test(name)) return "image/webp";
  if (/\.(svg)$/.test(name)) return "image/svg+xml";
  if (/\.(avif)$/.test(name)) return "image/avif";
  if (/\.(mp4|webm|mov)$/.test(name)) return "video/mp4";
  if (/\.(pdf)$/.test(name)) return "application/pdf";
  return mime;
}

function isOtherRoleChroniclePreviewImage(file: ChroniclePreviewFilePick): boolean {
  if (file.artifact_role !== "other") return false;
  if (!isChronicleInlinePreviewMime(inferChroniclePreviewMime(file))) return false;
  const n = String(file.original_filename || "").toLowerCase();
  if (!n) return false;
  return (
    n.includes("preview") ||
    n.includes("view-") ||
    n.includes("turntable") ||
    /[._-](iso|front|side|top)\b/.test(n) ||
    /\b(iso|front|side|top)[._-]/.test(n)
  );
}

/** Pick still/video artifact for Chronicle (preview role, view tiles, or image primary). */
export function pickChroniclePreviewFile(files: ChroniclePreviewFilePick[] | null | undefined): ChroniclePreviewFilePick | null {
  const list = Array.isArray(files) ? files : [];
  const preview = list.find((f) => f.artifact_role === "preview" && hasChroniclePreviewStorage(f));
  if (preview) {
    const mime = inferChroniclePreviewMime(preview);
    if (!mime || isChronicleInlinePreviewMime(mime)) return preview;
  }
  const other = list.find((f) => isOtherRoleChroniclePreviewImage(f) && hasChroniclePreviewStorage(f));
  if (other) return other;
  const primary = list.find(
    (f) =>
      f.artifact_role === "primary" &&
      hasChroniclePreviewStorage(f) &&
      isChronicleInlinePreviewMime(inferChroniclePreviewMime(f)),
  );
  return primary ?? null;
}

/** Chronicle / time machine: pick preview artifact without requiring signed_url on JSON. */
export function pickStatePreviewFile(state: StateWithFile): StateFile | null {
  const hit = pickChroniclePreviewFile(state.files ?? []);
  return (hit as StateFile | null) ?? null;
}

export function isChronicleInlinePreviewMime(mime: string | null | undefined): boolean {
  const m = String(mime || "").toLowerCase();
  return m.startsWith("image/") || m.startsWith("video/") || m === "application/pdf";
}

export function stateInlinePreviewUrl(stateId: string): string {
  return `/api/states/${encodeURIComponent(stateId)}/preview-inline`;
}
