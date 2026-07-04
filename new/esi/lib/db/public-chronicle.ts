import { listOooChronicleTimeline } from "@/lib/db/ooo-chronicle";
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
};

/** Public vault chronicle — OOO History timeline (ooo_events), fallback to commits. */
export async function listPublicChronicleFrames(
  projectId: string,
  limit = 64,
): Promise<PublicChronicleFrame[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: project } = await admin
    .from("projects")
    .select("id, visibility")
    .eq("id", projectId)
    .maybeSingle();

  if (!project || project.visibility !== "public") return [];

  return listOooChronicleTimeline(projectId, limit);
}
