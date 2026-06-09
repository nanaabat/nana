import { getCurrentUser } from "@/lib/auth/session";
import { getOrCreateProfileForUser, updateProfileForUser } from "@/lib/db/profiles";
import { jsonError, jsonOk } from "@/lib/api/http-error";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  try {
    const profile = await getOrCreateProfileForUser(user);
    return jsonOk(request, {
      public: {
        handle: profile.handle,
        displayName: profile.displayName,
        bio: profile.bio,
        tagline: profile.tagline,
        avatarUrl: profile.avatarUrl ?? undefined,
      },
      private: {
        studioNote: profile.studioNote,
        defaultVaultVisibility: profile.defaultVaultVisibility,
      },
      publicUrl: `/u/${profile.handle}`,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load profile";
    return jsonError(request, 500, { code: "profile_read_failed", message });
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });

  let body: {
    handle?: string;
    displayName?: string;
    bio?: string;
    tagline?: string;
    avatarUrl?: string | null;
    studioNote?: string;
    defaultVaultVisibility?: "private" | "unlisted" | "public";
  };

  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  try {
    await getOrCreateProfileForUser(user);
    const profile = await updateProfileForUser(user.id, body);
    return jsonOk(request, {
      public: {
        handle: profile.handle,
        displayName: profile.displayName,
        bio: profile.bio,
        tagline: profile.tagline,
        avatarUrl: profile.avatarUrl ?? undefined,
      },
      private: {
        studioNote: profile.studioNote,
        defaultVaultVisibility: profile.defaultVaultVisibility,
      },
      publicUrl: `/u/${profile.handle}`,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to update profile";
    return jsonError(request, 500, { code: "profile_update_failed", message });
  }
}
