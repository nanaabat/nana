/**
 * Strip owner-only fields from public profile payloads.
 * Public surfaces must never return studio notes, vault defaults, or private moments.
 */

const PRIVATE_KEYS = [
  "studioNote",
  "studio_note",
  "defaultVaultVisibility",
  "default_vault_visibility",
  "private",
  "privateProfile",
] as const;

export type PublicSafeMoment = {
  id: string;
  kind: string;
  visibility: string;
  caption: string;
  createdAt: string;
  projectId?: string;
  projectTitle?: string;
  mediaUrl?: string;
  mediaKind?: string;
  stateCount?: number;
  mediaObjectPosition?: string;
  aspect?: string;
  feedLayout?: string;
  collage?: string;
  processStamps?: Array<{
    id: string;
    label: string;
    sortOrder: number;
    faceMediaUrl?: string;
    faceMediaKind?: string;
    options: Array<{
      id: string;
      label: string;
      mediaUrl: string;
      mediaKind?: string;
      sortOrder: number;
      focal?: string;
    }>;
  }>;
};

export type PublicSafeProfile = {
  handle: string;
  displayName: string;
  bio: string;
  tagline: string;
  avatarUrl?: string;
  avatarObjectPosition?: string;
  pulseNote?: string;
  timeMachineMark?: boolean;
};

export function isPublicSafeProfileKey(key: string): boolean {
  return !(PRIVATE_KEYS as readonly string[]).includes(key);
}

/** Keep only public-safe keys on a profile object. */
export function filterPublicProfileFields(
  profile: Record<string, unknown> | null | undefined,
): PublicSafeProfile | null {
  if (!profile || typeof profile !== "object") return null;
  const handle = typeof profile.handle === "string" ? profile.handle : "";
  if (!handle) return null;
  return {
    handle,
    displayName: typeof profile.displayName === "string" ? profile.displayName : "",
    bio: typeof profile.bio === "string" ? profile.bio : "",
    tagline: typeof profile.tagline === "string" ? profile.tagline : "",
    avatarUrl: typeof profile.avatarUrl === "string" ? profile.avatarUrl : undefined,
    avatarObjectPosition:
      typeof profile.avatarObjectPosition === "string"
        ? profile.avatarObjectPosition
        : undefined,
    pulseNote: typeof profile.pulseNote === "string" ? profile.pulseNote : undefined,
    timeMachineMark: profile.timeMachineMark === true,
  };
}

/** Drop private moments and strip unexpected private keys from moment rows. */
export function filterPublicMoments(
  moments: Array<Record<string, unknown> | PublicSafeMoment> | null | undefined,
): PublicSafeMoment[] {
  if (!Array.isArray(moments)) return [];
  const out: PublicSafeMoment[] = [];
  for (const raw of moments) {
    if (!raw || typeof raw !== "object") continue;
    const visibility = String((raw as { visibility?: unknown }).visibility ?? "");
    if (visibility !== "public") continue;
    const id = String((raw as { id?: unknown }).id ?? "");
    if (!id) continue;
    out.push({
      id,
      kind: String((raw as { kind?: unknown }).kind ?? "media"),
      visibility: "public",
      caption: String((raw as { caption?: unknown }).caption ?? ""),
      createdAt: String(
        (raw as { createdAt?: unknown; created_at?: unknown }).createdAt ??
          (raw as { created_at?: unknown }).created_at ??
          "",
      ),
      projectId:
        (raw as { projectId?: unknown }).projectId != null
          ? String((raw as { projectId?: unknown }).projectId)
          : (raw as { project_id?: unknown }).project_id != null
            ? String((raw as { project_id?: unknown }).project_id)
            : undefined,
      projectTitle:
        (raw as { projectTitle?: unknown }).projectTitle != null
          ? String((raw as { projectTitle?: unknown }).projectTitle)
          : undefined,
      mediaUrl:
        (raw as { mediaUrl?: unknown }).mediaUrl != null
          ? String((raw as { mediaUrl?: unknown }).mediaUrl)
          : (raw as { media_url?: unknown }).media_url != null
            ? String((raw as { media_url?: unknown }).media_url)
            : undefined,
      mediaKind:
        (raw as { mediaKind?: unknown }).mediaKind != null
          ? String((raw as { mediaKind?: unknown }).mediaKind)
          : undefined,
      stateCount:
        typeof (raw as { stateCount?: unknown }).stateCount === "number"
          ? ((raw as { stateCount: number }).stateCount)
          : undefined,
      mediaObjectPosition:
        (raw as { mediaObjectPosition?: unknown }).mediaObjectPosition != null
          ? String((raw as { mediaObjectPosition?: unknown }).mediaObjectPosition)
          : undefined,
      aspect:
        (raw as { aspect?: unknown }).aspect != null
          ? String((raw as { aspect?: unknown }).aspect)
          : undefined,
      feedLayout:
        (raw as { feedLayout?: unknown; feed_layout?: unknown }).feedLayout != null
          ? String((raw as { feedLayout?: unknown }).feedLayout)
          : (raw as { feed_layout?: unknown }).feed_layout != null
            ? String((raw as { feed_layout?: unknown }).feed_layout)
            : undefined,
      collage:
        (raw as { collage?: unknown }).collage != null
          ? String((raw as { collage?: unknown }).collage)
          : undefined,
      processStamps: Array.isArray((raw as { processStamps?: unknown }).processStamps)
        ? ((raw as { processStamps: PublicSafeMoment["processStamps"] }).processStamps)
        : undefined,
    });
  }
  return out;
}

/** Assert a serialized public API body never contains owner-only keys. */
export function publicPayloadLeaksPrivate(payload: unknown): string[] {
  const json = JSON.stringify(payload ?? {});
  const leaks: string[] = [];
  for (const key of PRIVATE_KEYS) {
    // Match JSON object keys only
    if (json.includes(`"${key}"`)) leaks.push(key);
  }
  return leaks;
}
