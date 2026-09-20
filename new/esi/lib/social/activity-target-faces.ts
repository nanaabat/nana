import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { SocialNotificationRow } from "@/lib/db/ii1-notifications";

export type ActivityTargetFace = {
  thumbUrl?: string;
  title?: string;
};

function captionTitle(raw: string | null | undefined): string | undefined {
  const text = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!text) return undefined;
  return text.slice(0, 72);
}

/** Batch-load post / vault faces so Activity rows can show which work was touched. */
export async function loadActivityTargetFaces(
  rows: Array<Pick<SocialNotificationRow, "targetId" | "targetKind">>,
): Promise<Map<string, ActivityTargetFace>> {
  const faces = new Map<string, ActivityTargetFace>();
  const admin = createSupabaseServiceRoleClient();
  if (!admin || rows.length === 0) return faces;

  const momentIds = [
    ...new Set(rows.filter((r) => r.targetKind === "moment").map((r) => r.targetId).filter(Boolean)),
  ];
  const projectIds = [
    ...new Set(rows.filter((r) => r.targetKind === "project").map((r) => r.targetId).filter(Boolean)),
  ];

  if (momentIds.length > 0) {
    const { data } = await admin
      .from("esi_profile_moments")
      .select("id, caption, media_url")
      .in("id", momentIds);
    for (const row of data ?? []) {
      faces.set(String(row.id), {
        thumbUrl: row.media_url != null ? String(row.media_url) : undefined,
        title: captionTitle(row.caption != null ? String(row.caption) : undefined),
      });
    }
  }

  if (projectIds.length > 0) {
    const { data } = await admin.from("projects").select("id, title, cover_preview_url").in("id", projectIds);
    for (const row of data ?? []) {
      faces.set(String(row.id), {
        thumbUrl: row.cover_preview_url != null ? String(row.cover_preview_url) : undefined,
        title: captionTitle(row.title != null ? String(row.title) : undefined) ?? "Vault",
      });
    }
  }

  return faces;
}

export function applyActivityTargetFaces(
  rows: SocialNotificationRow[],
  faces: Map<string, ActivityTargetFace>,
): SocialNotificationRow[] {
  return rows.map((row) => {
    const face = faces.get(row.targetId);
    if (!face) return row;
    return {
      ...row,
      targetThumbUrl: face.thumbUrl ?? row.targetThumbUrl,
      targetTitle: face.title ?? row.targetTitle,
    };
  });
}
