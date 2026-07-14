import { listOooChronicleBranches } from "@/lib/db/ooo-chronicle";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import { canReadProject, getProjectRole } from "@/lib/db/project-access";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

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
};

export type ProjectChronicleResult = {
  frames: PublicChronicleFrame[];
  branches: string[];
};

async function canReadChronicle(projectId: string, userId?: string | null): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const { data: project } = await admin
    .from("projects")
    .select("id, visibility")
    .eq("id", projectId)
    .maybeSingle();

  if (!project) return false;
  if (project.visibility === "public") return true;
  if (!userId) return false;

  const role = await getProjectRole(projectId, userId);
  return canReadProject(role);
}

/** Authorized chronicle — public projects, collaborators, and owners (fork viewers on public vaults). */
export async function listProjectChronicle(
  projectId: string,
  options?: { userId?: string | null; branchName?: string | null; limit?: number },
): Promise<ProjectChronicleResult | null> {
  const allowed = await canReadChronicle(projectId, options?.userId ?? null);
  if (!allowed) return null;

  const [frames, branches] = await Promise.all([
    listUnifiedChronicleTimeline(projectId, options?.limit ?? 64, options?.branchName ?? null),
    listOooChronicleBranches(projectId),
  ]);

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
