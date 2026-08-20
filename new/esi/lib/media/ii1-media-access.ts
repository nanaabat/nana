import { encodeIi1S3MediaRef } from "@/lib/media/ii1-s3-media-ref";

export type MediaAccessMoment = {
  id: string;
  user_id: string;
  visibility: string;
};

type QueryClient = {
  // Service-role client; table chains vary by PostgREST.
  from: (table: string) => any; // eslint-disable-line @typescript-eslint/no-explicit-any
};

export function parseMediaStorageParts(
  storagePath: string,
): { ownerUserId: string; folderId: string } | null {
  const parts = storagePath.split("/").filter(Boolean);
  if (parts.length < 3) return null;
  return { ownerUserId: parts[0]!, folderId: parts[1]! };
}

/** Refs that may be stored on the moment cover or a process face. */
export function mediaUrlCandidates(pathParam: string, storagePath: string): string[] {
  const out = new Set<string>();
  const add = (value: string) => {
    const trimmed = value.trim();
    if (trimmed) out.add(trimmed);
  };
  add(pathParam);
  add(storagePath);
  add(encodeIi1S3MediaRef(storagePath));
  if (pathParam.startsWith("s3m:") || pathParam.startsWith("mm:")) {
    add(pathParam.slice(pathParam.indexOf(":") + 1));
  }
  return [...out];
}

function asMoment(row: Record<string, unknown> | null | undefined): MediaAccessMoment | null {
  if (!row || row.id == null || row.user_id == null) return null;
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    visibility: String(row.visibility ?? "public"),
  };
}

function missingTable(message: string | undefined): boolean {
  return /does not exist|schema cache|PGRST|esi_moment_process/i.test(String(message || ""));
}

/**
 * Eager II.I uploads live at `{userId}/{batchId}/file`, not `{userId}/{momentId}/file`.
 * Resolve the moment by id when we can, otherwise by the stored media ref.
 */
export async function resolveMomentForMediaAccess(
  admin: QueryClient,
  ownerUserId: string,
  folderId: string,
  urlCandidates: string[],
): Promise<MediaAccessMoment | null> {
  const byId = await admin
    .from("esi_profile_moments")
    .select("id, user_id, visibility")
    .eq("id", folderId)
    .maybeSingle();
  const ownedById = asMoment(byId.data);
  if (ownedById && ownedById.user_id === ownerUserId) return ownedById;

  if (urlCandidates.length > 0) {
    const covers = await admin
      .from("esi_profile_moments")
      .select("id, user_id, visibility")
      .eq("user_id", ownerUserId)
      .in("media_url", urlCandidates)
      .limit(1);
    const cover = asMoment(covers.data?.[0]);
    if (cover && cover.user_id === ownerUserId) return cover;

    let linkedId: string | null = null;
    const options = await admin
      .from("esi_moment_process_options")
      .select("moment_id")
      .in("media_url", urlCandidates)
      .limit(1);
    if (!missingTable(options.error?.message)) {
      const id = options.data?.[0]?.moment_id;
      if (id != null) linkedId = String(id);
    }
    if (!linkedId) {
      const stamps = await admin
        .from("esi_moment_process_stamps")
        .select("moment_id")
        .in("face_media_url", urlCandidates)
        .limit(1);
      if (!missingTable(stamps.error?.message)) {
        const id = stamps.data?.[0]?.moment_id;
        if (id != null) linkedId = String(id);
      }
    }
    if (linkedId) {
      const linked = await admin
        .from("esi_profile_moments")
        .select("id, user_id, visibility")
        .eq("id", linkedId)
        .maybeSingle();
      const row = asMoment(linked.data);
      if (row && row.user_id === ownerUserId) return row;
    }
  }

  return null;
}
