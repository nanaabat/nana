/** Client helpers for profile pin toggle (vault list / detail + profile customize). */

import {
  decodePinnedProjectIds,
  encodePinnedProjectIds,
  PIN_GRID_MAX,
} from "@/lib/morpho/ii1-profile-data";
import type { ProjectWithMeta, Visibility } from "@/types/project";

export type PinToggleResult =
  | { ok: true; pinIds: string[] }
  | { ok: false; error: string; pinIds?: string[] };

export function vaultIsPinEligible(
  project: Pick<ProjectWithMeta, "visibility" | "fork_parent_id" | "membership_role">,
): boolean {
  const role = String(project.membership_role || "owner").trim() || "owner";
  if (role !== "owner") return false;
  if (project.fork_parent_id) return true;
  return project.visibility === "public";
}

export function visibilityLabel(visibility: Visibility): string {
  if (visibility === "public") return "Public";
  if (visibility === "unlisted") return "Unlisted";
  return "Private";
}

/** Soft-default seed: eligible owned vaults, newest first, capped. */
export function softDefaultPinIds(
  projects: Array<Pick<ProjectWithMeta, "id" | "visibility" | "fork_parent_id" | "membership_role" | "updated_at">>,
): string[] {
  return projects
    .filter((p) => vaultIsPinEligible(p))
    .slice()
    .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
    .map((p) => p.id)
    .slice(0, PIN_GRID_MAX);
}

/**
 * Apply pin/unpin against decoded state.
 * `current` null = never customized (seed soft-default first).
 */
export function applyPinToggle(
  current: string[] | null,
  projectId: string,
  pin: boolean,
  eligibleSeedIds: string[],
): PinToggleResult {
  const base = current == null ? [...eligibleSeedIds] : [...current];
  if (pin) {
    if (base.includes(projectId)) return { ok: true, pinIds: base.slice(0, PIN_GRID_MAX) };
    if (base.length >= PIN_GRID_MAX) {
      return {
        ok: false,
        error: `You can pin up to ${PIN_GRID_MAX} vaults. Unpin one first.`,
        pinIds: base,
      };
    }
    return { ok: true, pinIds: [...base, projectId].slice(0, PIN_GRID_MAX) };
  }
  return { ok: true, pinIds: base.filter((id) => id !== projectId) };
}

export async function fetchDecodedPinnedProjectIds(): Promise<string[] | null> {
  const res = await fetch("/api/profile", { credentials: "include", cache: "no-store" });
  if (!res.ok) throw new Error("Could not load pins");
  const data = (await res.json().catch(() => ({}))) as {
    private?: { pinnedProjectIds?: string[] };
  };
  return decodePinnedProjectIds(data.private?.pinnedProjectIds ?? []);
}

export async function saveEncodedPinnedProjectIds(pinIds: string[]): Promise<void> {
  const res = await fetch("/api/profile", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pinnedProjectIds: encodePinnedProjectIds(pinIds) }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    throw new Error(data.message || data.error || "Could not save pins");
  }
}

/** Load pins, toggle one vault, persist. Returns next explicit pin id list. */
export async function toggleVaultProfilePin(input: {
  projectId: string;
  pin: boolean;
  eligibleSeedIds: string[];
  /** Optional cached decoded pins to avoid an extra GET. */
  current?: string[] | null;
}): Promise<PinToggleResult> {
  const current =
    input.current !== undefined ? input.current : await fetchDecodedPinnedProjectIds();
  const next = applyPinToggle(current, input.projectId, input.pin, input.eligibleSeedIds);
  if (!next.ok) return next;
  await saveEncodedPinnedProjectIds(next.pinIds);
  return next;
}

export { PIN_GRID_MAX, decodePinnedProjectIds, encodePinnedProjectIds };
