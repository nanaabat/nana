/**
 * User profiles + portfolio moments.
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  isPlaceholderProfileHandle,
  ownerSlugFromEmail,
  ownerSlugFromUserMetadata,
  slugify,
} from "@/lib/utils/slug";
import type { MomentKind, MomentMediaKind, MomentVisibility, ProfileMoment } from "@/types/profile";
import type { ProjectWithMeta } from "@/types/project";
import type { User } from "@supabase/supabase-js";

export const MOMENT_MEDIA_BUCKET = "moment-media";

export type UserProfileRow = {
  userId: string;
  handle: string;
  displayName: string;
  bio: string;
  tagline: string;
  avatarUrl: string | null;
  studioNote: string;
  defaultVaultVisibility: "private" | "unlisted" | "public";
};

function handleFromUser(user: User): string {
  const fromMeta = ownerSlugFromUserMetadata(user.user_metadata as Record<string, unknown>);
  if (fromMeta !== "user") return fromMeta;
  return ownerSlugFromEmail(user.email);
}

function normalizeProfileRow(row: Record<string, unknown>): UserProfileRow {
  return {
    userId: String(row.user_id),
    handle: String(row.handle),
    displayName: String(row.display_name ?? ""),
    bio: String(row.bio ?? ""),
    tagline: String(row.tagline ?? ""),
    avatarUrl: row.avatar_url != null ? String(row.avatar_url) : null,
    studioNote: String(row.studio_note ?? ""),
    defaultVaultVisibility: (row.default_vault_visibility as UserProfileRow["defaultVaultVisibility"]) ?? "private",
  };
}

function normalizeMomentRow(row: Record<string, unknown>, mediaUrl?: string | null): ProfileMoment {
  return {
    id: String(row.id),
    kind: row.kind as MomentKind,
    visibility: row.visibility as MomentVisibility,
    caption: String(row.caption ?? ""),
    createdAt: String(row.created_at),
    projectId: row.project_id != null ? String(row.project_id) : undefined,
    mediaKind: row.media_kind != null ? (row.media_kind as MomentMediaKind) : undefined,
    mediaUrl: mediaUrl ?? undefined,
  };
}

async function signedMediaUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  try {
    const supabase = createSupabaseServiceRoleClient();
    if (!supabase) return null;
    const { data } = await supabase.storage.from(MOMENT_MEDIA_BUCKET).createSignedUrl(path, 60 * 60);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

export async function getOrCreateProfileForUser(user: User): Promise<UserProfileRow> {
  const supabase = await createSupabaseServerClient();
  const { data: existing, error: readError } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError && !/relation.*does not exist/i.test(readError.message)) {
    throw new Error(readError.message);
  }

  if (existing) {
    const profile = normalizeProfileRow(existing as Record<string, unknown>);
    const canonicalHandle = handleFromUser(user);
    if (isPlaceholderProfileHandle(profile.handle) && canonicalHandle !== profile.handle) {
      try {
        return await updateProfileForUser(user.id, { handle: canonicalHandle });
      } catch {
        return { ...profile, handle: canonicalHandle };
      }
    }
    return profile;
  }

  const handle = handleFromUser(user);
  const displayName =
    (user.user_metadata as { name?: string; full_name?: string })?.name ??
    (user.user_metadata as { full_name?: string })?.full_name ??
    user.email ??
    "Account";

  const { data: inserted, error: insertError } = await supabase
    .from("user_profiles")
    .insert({
      user_id: user.id,
      handle,
      display_name: displayName,
      tagline: "Live builds · real moments · public portfolio",
      bio: "Design time machine. Every save, every moment — vaults, commits, and the real work behind them.",
    })
    .select("*")
    .single();

  if (insertError) {
    if (/relation.*does not exist/i.test(insertError.message)) {
      return {
        userId: user.id,
        handle,
        displayName,
        bio: "Design time machine. Every save, every moment — vaults, commits, and the real work behind them.",
        tagline: "Live builds · real moments · public portfolio",
        avatarUrl: null,
        studioNote: "Behind the scenes: pair folders, link vaults, and build your Chronicle.",
        defaultVaultVisibility: "private",
      };
    }
    throw new Error(insertError.message);
  }

  return normalizeProfileRow(inserted as Record<string, unknown>);
}

export async function updateProfileForUser(
  userId: string,
  patch: Partial<{
    handle: string;
    displayName: string;
    bio: string;
    tagline: string;
    avatarUrl: string | null;
    studioNote: string;
    defaultVaultVisibility: "private" | "unlisted" | "public";
  }>
): Promise<UserProfileRow> {
  const supabase = await createSupabaseServerClient();
  const row: Record<string, unknown> = {};
  if (patch.handle != null) row.handle = slugify(patch.handle, 40);
  if (patch.displayName != null) row.display_name = patch.displayName;
  if (patch.bio != null) row.bio = patch.bio;
  if (patch.tagline != null) row.tagline = patch.tagline;
  if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;
  if (patch.studioNote != null) row.studio_note = patch.studioNote;
  if (patch.defaultVaultVisibility != null) row.default_vault_visibility = patch.defaultVaultVisibility;

  const { data, error } = await supabase
    .from("user_profiles")
    .update(row)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return normalizeProfileRow(data as Record<string, unknown>);
}

export async function listMomentsForUser(
  userId: string,
  visibility?: MomentVisibility
): Promise<ProfileMoment[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("profile_moments")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (visibility) query = query.eq("visibility", visibility);

  const { data, error } = await query;
  if (error) {
    if (/relation.*does not exist/i.test(error.message)) return [];
    throw new Error(error.message);
  }

  const rows = (data ?? []) as Record<string, unknown>[];
  return Promise.all(
    rows.map(async (row) => normalizeMomentRow(row, await signedMediaUrl(String(row.media_path ?? ""))))
  );
}

export async function createMomentForUser(
  userId: string,
  input: {
    kind: MomentKind;
    visibility: MomentVisibility;
    caption: string;
    projectId?: string | null;
    mediaPath?: string | null;
    mediaKind?: MomentMediaKind | null;
  }
): Promise<ProfileMoment> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profile_moments")
    .insert({
      user_id: userId,
      kind: input.kind,
      visibility: input.visibility,
      caption: input.caption,
      project_id: input.projectId ?? null,
      media_path: input.mediaPath ?? null,
      media_kind: input.mediaKind ?? null,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  const row = data as Record<string, unknown>;
  return normalizeMomentRow(row, await signedMediaUrl(String(row.media_path ?? "")));
}

export async function attachMediaToMoment(
  userId: string,
  momentId: string,
  mediaPath: string,
  mediaKind: MomentMediaKind
): Promise<ProfileMoment> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("profile_moments")
    .update({ media_path: mediaPath, media_kind: mediaKind, kind: "media" })
    .eq("id", momentId)
    .eq("user_id", userId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  const row = data as Record<string, unknown>;
  return normalizeMomentRow(row, await signedMediaUrl(String(row.media_path ?? "")));
}

export async function deleteMomentForUser(userId: string, momentId: string): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: row, error: readError } = await supabase
    .from("profile_moments")
    .select("media_path")
    .eq("id", momentId)
    .eq("user_id", userId)
    .maybeSingle();

  if (readError) throw new Error(readError.message);

  const { error } = await supabase
    .from("profile_moments")
    .delete()
    .eq("id", momentId)
    .eq("user_id", userId);

  if (error) throw new Error(error.message);

  const mediaPath = row?.media_path as string | null | undefined;
  if (mediaPath && !mediaPath.startsWith("http")) {
    try {
      await supabase.storage.from(MOMENT_MEDIA_BUCKET).remove([mediaPath]);
    } catch {
      // best effort
    }
  }
}

export async function uploadMomentMedia(
  userId: string,
  momentId: string,
  file: File
): Promise<{ path: string; kind: MomentMediaKind }> {
  const supabase = await createSupabaseServerClient();
  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  const safeExt = ext.replace(/[^a-z0-9]/g, "") || "bin";
  const path = `${userId}/${momentId}/${Date.now()}.${safeExt}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await supabase.storage.from(MOMENT_MEDIA_BUCKET).upload(path, buffer, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw new Error(error.message);
  const kind: MomentMediaKind = file.type.startsWith("video/") ? "video" : "photo";
  return { path, kind };
}

export type PublicProfilePayload = {
  profile: UserProfileRow;
  moments: ProfileMoment[];
  publicProjects: Pick<ProjectWithMeta, "id" | "title" | "slug" | "state_count" | "last_state_at" | "visibility">[];
};

export async function getPublicProfileByHandle(handle: string): Promise<PublicProfilePayload | null> {
  const normalized = slugify(handle, 40);
  const supabase = createSupabaseServiceRoleClient();
  if (!supabase) return null;

  const { data: profileRow, error: profileError } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("handle", normalized)
    .maybeSingle();

  if (profileError || !profileRow) return null;

  const profile = normalizeProfileRow(profileRow as Record<string, unknown>);
  const avatarSigned = profile.avatarUrl ? await signedMediaUrl(profile.avatarUrl) : null;
  if (avatarSigned) profile.avatarUrl = avatarSigned;

  const { data: momentRows } = await supabase
    .from("profile_moments")
    .select("*")
    .eq("user_id", profile.userId)
    .eq("visibility", "public")
    .order("created_at", { ascending: false });

  const moments = await Promise.all(
    ((momentRows ?? []) as Record<string, unknown>[]).map(async (row) =>
      normalizeMomentRow(row, await signedMediaUrl(String(row.media_path ?? "")))
    )
  );

  const { data: projectRows } = await supabase
    .from("projects")
    .select("id, title, slug, state_count, last_state_at, visibility")
    .eq("owner_id", profile.userId)
    .eq("visibility", "public")
    .order("updated_at", { ascending: false });

  const publicProjects = (projectRows ?? []).map((row) => ({
    id: String((row as Record<string, unknown>).id),
    title: String((row as Record<string, unknown>).title),
    slug: String((row as Record<string, unknown>).slug ?? ""),
    state_count: Number((row as Record<string, unknown>).state_count ?? 0),
    last_state_at:
      (row as Record<string, unknown>).last_state_at != null
        ? String((row as Record<string, unknown>).last_state_at)
        : null,
    visibility: "public" as const,
  }));

  return { profile, moments, publicProjects };
}
