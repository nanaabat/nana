import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { GeometryIndexDraft } from "@/lib/doud-campus/geometry-index";

export async function recordCampusGeometryBuild(input: {
  userId: string;
  draft: GeometryIndexDraft;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !input.userId) return;
  const { error } = await admin.from("doud_campus_geometry_builds").insert({
    user_id: input.userId,
    kind: input.draft.kind,
    host: input.draft.host,
    command: input.draft.command,
    vault_id: input.draft.vaultId,
    project_id: input.draft.projectId,
    content_hash: input.draft.contentHash,
    object_count: input.draft.objectCount,
    byte_size: input.draft.byteSize,
  });
  if (error && !/doud_campus_geometry_builds|relation|does not exist/i.test(error.message)) {
    console.error("[doud-campus/geometry]", error.message);
  }
}
