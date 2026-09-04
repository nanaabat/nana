import { enrichFramesWithCadDownload } from "@/lib/db/chronicle-cad-download";
import { listOooChronicleBranches } from "@/lib/db/ooo-chronicle";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  applyTipPreviewFallback,
  cascadeChronicleFramePreviews,
} from "@/lib/chronicle/chronicle-frame-previews";
import { resolveProjectChronicleTipPreview } from "@/lib/chronicle/resolve-project-chronicle-tip-preview";

export type PublicChronicleFrame = {
  stateId: string;
  label: string;
  previewUrl: string | null;
  previewKind: "image" | "video" | "none";
  createdAt: string;
  index: number;
  filename?: string;
  ext?: string;
  fileKind?: string;
  isLatest?: boolean;
  eventKind?: string;
  actorLabel?: string;
  oooEventId?: string;
  branchName?: string;
  /** CAD host ToolRef (rhino, illustrator, …) — from ooo_events.source_tool */
  tool?: string;
  /** Echo change_summary classes — for ORWD v1 CAD tokens */
  changeClasses?: string[];
  /** Echo change_summary channels — spatial | geometry | material | relation */
  channels?: string[];
  /** Optional GeometryDescriptor fingerprint for v2 similarity. */
  descriptorFingerprint?: string | null;
  /** Normalized layer/part tags from Echo payload (Rhino layers, etc.). */
  scopeTags?: string[];
  /** Echo lane_key — model | drawings | presentation | other */
  laneKey?: string;
  /** Free-text design intent when event_kind=intent */
  intent?: string | null;
  /** Active OOO host model id at capture (column or payload fallback). */
  hostModelId?: string;
  /** Exact host CAD bytes available for browser download (original .3dm / .ai / …). */
  canDownload?: boolean;
  downloadFilename?: string;
  downloadKind?: "state_primary" | "gos_sheet";
  gosMomentId?: string;
  gosVaultId?: string;
  /** Exact file can be opened in a CAD host (download + OS open, or Land in host). */
  canOpenInCad?: boolean;
  /** Button label, e.g. Open in Rhino / Open in Illustrator. */
  openInCadLabel?: string;
  /** Why Download is blocked when canDownload is false. */
  tipCadBlockedReason?: "no_tip_on_project" | "service_role_unavailable";
  /** Echo Seal tip (ooo_echo_seals). Download is the CAD blob stored for this Seal. */
  isSealTip?: boolean;
  /** One-line Seal note (what changed). */
  sealNote?: string | null;
};

export type ProjectChronicleResult = {
  frames: PublicChronicleFrame[];
  branches: string[];
};

/**
 * Same gate as chronicle JSON + viewport PNG preview:
 * public vaults are readable by anyone; private needs membership.
 */
export async function canAccessProjectChronicle(
  projectId: string,
  userId?: string | null,
): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const { data: project } = await admin
    .from("projects")
    .select("id, visibility")
    .eq("id", projectId)
    .maybeSingle();

  if (!project) return false;
  // Public + unlisted: anyone with the link (unlisted is not listed on profiles).
  if (project.visibility === "public" || project.visibility === "unlisted") return true;
  if (!userId) return false;

  const role = await getProjectRole(projectId, userId);
  return canReadProject(role);
}

/** Authorized chronicle — public projects, collaborators, and owners (fork viewers on public vaults). */
export async function listProjectChronicle(
  projectId: string,
  options?: { userId?: string | null; branchName?: string | null; limit?: number },
): Promise<ProjectChronicleResult | null> {
  const allowed = await canAccessProjectChronicle(projectId, options?.userId ?? null);
  if (!allowed) return null;

  const [rawFrames, branches] = await Promise.all([
    listUnifiedChronicleTimeline(projectId, options?.limit ?? 64, options?.branchName ?? null),
    listOooChronicleBranches(projectId),
  ]);
  const withCad = await enrichFramesWithCadDownload(projectId, rawFrames);

  let forkParentProjectId: string | null = null;
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data: projectRow } = await admin
      .from("projects")
      .select("fork_parent_id")
      .eq("id", projectId)
      .maybeSingle();
    const parentId = (projectRow as { fork_parent_id?: string | null } | null)?.fork_parent_id;
    forkParentProjectId = parentId != null ? String(parentId).trim() || null : null;
  }

  let frames = cascadeChronicleFramePreviews(withCad);
  const needsTipFallback = frames.some(
    (f) => !f.previewUrl || f.previewKind === "none",
  );
  if (needsTipFallback) {
    const tipPreview = await resolveProjectChronicleTipPreview(projectId, forkParentProjectId);
    if (tipPreview) {
      frames = applyTipPreviewFallback(frames, tipPreview);
      frames = cascadeChronicleFramePreviews(frames);
    }
  }

  return { frames, branches };
}

/** Public vault chronicle — OOO History timeline (ooo_events), fallback to commits. */
export async function listPublicChronicleFrames(
  projectId: string,
  limit = 64,
  branchName?: string | null,
): Promise<PublicChronicleFrame[]> {
  const result = await listProjectChronicle(projectId, { branchName, limit });
  return result?.frames ?? [];
}
