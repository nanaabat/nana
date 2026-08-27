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

/**
 * Normalize stored refs, proxy URLs, and prefixed keys to a bare object key.
 * Used so avatar_url and media_url rows match the storage path on the wire.
 */
export function normalizeMediaRefKey(ref: string | null | undefined): string {
  let value = String(ref ?? "").trim();
  if (!value) return "";

  if (value.includes("/api/moments/media")) {
    try {
      const url = new URL(value, "https://local.invalid");
      const path = url.searchParams.get("path");
      if (path) value = path;
    } catch {
      /* keep value */
    }
  }

  try {
    value = decodeURIComponent(value);
  } catch {
    /* keep value */
  }

  if (value.startsWith("s3m:") || value.startsWith("mm:")) {
    value = value.slice(value.indexOf(":") + 1);
  }

  return value.replace(/^\/+/, "");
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
  const key = normalizeMediaRefKey(pathParam) || normalizeMediaRefKey(storagePath);
  if (key) {
    add(key);
    add(encodeIi1S3MediaRef(key));
    add(`mm:${key}`);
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

function storedRefMatchesCandidates(
  stored: string | null | undefined,
  storagePath: string,
  urlCandidates: string[],
): boolean {
  if (stored == null) return false;
  const trimmed = String(stored).trim();
  if (!trimmed) return false;
  if (urlCandidates.includes(trimmed)) return true;
  const key = normalizeMediaRefKey(trimmed);
  return Boolean(key) && (key === storagePath || urlCandidates.includes(key));
}

/**
 * Eager II.I uploads live at `{userId}/{batchId}/file`, not `{userId}/{momentId}/file`.
 * Resolve the moment by id when we can, otherwise by the stored media ref.
 *
 * Collab / fork: object keys may live under a collaborator or parent-fork user folder
 * while the visible post is owned by someone else. Linkage via media_url wins over
 * path-owner === moment.user_id.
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
    const coversOwned = await admin
      .from("esi_profile_moments")
      .select("id, user_id, visibility")
      .eq("user_id", ownerUserId)
      .in("media_url", urlCandidates)
      .limit(1);
    const coverOwned = asMoment(coversOwned.data?.[0]);
    if (coverOwned) return coverOwned;

    // Forks keep parent object keys while the child moment has a different user_id.
    // Prefer a public row when the same object is referenced by multiple moments.
    const coversAny = await admin
      .from("esi_profile_moments")
      .select("id, user_id, visibility")
      .in("media_url", urlCandidates)
      .limit(8);
    const coverRows: MediaAccessMoment[] = (coversAny.data ?? [])
      .map((row: Record<string, unknown>) => asMoment(row))
      .filter((row: MediaAccessMoment | null): row is MediaAccessMoment => row != null);
    const coverPublic = coverRows.find((row: MediaAccessMoment) => row.visibility === "public");
    if (coverPublic) return coverPublic;
    if (coverRows[0]) return coverRows[0];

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
      // Collab lane media is under the collaborator's user folder; moment owner differs.
      if (row) return row;
    }
  }

  return null;
}

/**
 * Profile avatars use the same S3 layout as process media (`userId/pending-…/file`)
 * but are not linked to a moment. Treat a matching avatar_url as public chrome.
 */
export async function resolveProfileAvatarForMediaAccess(
  admin: QueryClient,
  ownerUserId: string,
  storagePath: string,
  urlCandidates: string[],
): Promise<boolean> {
  const { data, error } = await admin
    .from("esi_profiles")
    .select("avatar_url")
    .eq("user_id", ownerUserId)
    .maybeSingle();
  if (error || !data) return false;
  return storedRefMatchesCandidates(
    data.avatar_url != null ? String(data.avatar_url) : null,
    storagePath,
    urlCandidates,
  );
}
