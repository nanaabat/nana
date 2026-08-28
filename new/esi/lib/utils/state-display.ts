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

/** Chronicle / time machine: pick preview artifact without requiring signed_url on JSON. */
export function pickStatePreviewFile(state: StateWithFile): StateFile | null {
  const files = state.files ?? [];
  const preview = files.find(
    (file) => file.artifact_role === "preview" && String(file.storage_path || "").trim(),
  );
  if (preview) return preview;
  const primary = files.find(
    (file) => file.artifact_role === "primary" && String(file.storage_path || "").trim(),
  );
  return primary ?? null;
}

export function isChronicleInlinePreviewMime(mime: string | null | undefined): boolean {
  const m = String(mime || "").toLowerCase();
  return m.startsWith("image/") || m.startsWith("video/") || m === "application/pdf";
}

export function stateInlinePreviewUrl(stateId: string): string {
  return `/api/states/${encodeURIComponent(stateId)}/preview-inline`;
}
