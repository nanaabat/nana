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
