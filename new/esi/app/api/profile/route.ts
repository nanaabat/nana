import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import {
  ensureProfileForUser,
  getProfileStateForUser,
  isProfileHandleAvailable,
  isValidProfileHandle,
  normalizeProfileHandle,
  updateProfileForUser,
} from "@/lib/db/profiles";
import { isPlaceholderProfileHandle } from "@/lib/utils/slug";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    await ensureProfileForUser(user);
    const state = await getProfileStateForUser(user);
    return jsonOk(request, state);
  } catch (e) {
    return jsonError(request, 503, {
      code: "profile_failed",
      message: e instanceof Error ? e.message : "Could not load profile",
    });
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  try {
    await ensureProfileForUser(user);

    const patch: Parameters<typeof updateProfileForUser>[1] = {};

    if (typeof body.handle === "string") {
      const handle = normalizeProfileHandle(body.handle);
      if (!isValidProfileHandle(handle)) {
        return jsonError(request, 400, {
          code: "invalid_handle",
          message: "Handle must be 3-40 characters: letters, numbers, dots, dashes, underscores.",
        });
      }
      const available = await isProfileHandleAvailable(handle, user.id);
      if (!available) {
        return jsonError(request, 409, {
          code: "handle_taken",
          message: "That handle is already taken.",
        });
      }
      patch.handle = handle;
    }

    if (typeof body.displayName === "string") patch.display_name = body.displayName;
    if (typeof body.display_name === "string") patch.display_name = body.display_name;
    if (typeof body.firstName === "string") patch.first_name = body.firstName;
    if (typeof body.first_name === "string") patch.first_name = body.first_name;
    if (typeof body.lastName === "string") patch.last_name = body.lastName;
    if (typeof body.last_name === "string") patch.last_name = body.last_name;
    if (typeof body.birthday === "string" || body.birthday === null) {
      patch.birthday = body.birthday === null ? null : String(body.birthday).slice(0, 10);
    }
    if (typeof body.countryCode === "string" || body.countryCode === null) {
      patch.country_code =
        body.countryCode === null ? null : String(body.countryCode).toUpperCase().slice(0, 2);
    }
    if (typeof body.country_code === "string" || body.country_code === null) {
      patch.country_code =
        body.country_code === null ? null : String(body.country_code).toUpperCase().slice(0, 2);
    }
    if (body.signupProvider === "email" || body.signupProvider === "google") {
      patch.signup_provider = body.signupProvider;
    }
    if (body.signup_provider === "email" || body.signup_provider === "google") {
      patch.signup_provider = body.signup_provider;
    }
    if (typeof body.bio === "string") patch.bio = body.bio;
    if (typeof body.tagline === "string") patch.tagline = body.tagline;
    if (typeof body.avatarUrl === "string") {
      const { isDataAvatarUrl } = await import("@/lib/profile/avatar-url");
      if (isDataAvatarUrl(body.avatarUrl)) {
        return jsonError(request, 400, {
          code: "avatar_data_url",
          message: "Avatar must be an uploaded image URL, not an embedded data URL.",
        });
      }
      patch.avatar_url = body.avatarUrl;
    }
    if (body.avatarUrl === null) patch.avatar_url = null;
    if (typeof body.avatarObjectPosition === "string") patch.avatar_object_position = body.avatarObjectPosition;
    if (typeof body.pulseNote === "string") patch.pulse_note = body.pulseNote;
    if (typeof body.studioNote === "string") patch.studio_note = body.studioNote;
    if (body.captureCountry === true || body.capture_country === true) {
      const { getRequestCountry } = await import("@/lib/geo/request-country");
      const country = getRequestCountry(request.headers);
      if (country) patch.country_code = country;
    }
    if (typeof body.defaultVaultVisibility === "string") {
      const v = body.defaultVaultVisibility;
      if (v === "public" || v === "unlisted" || v === "private") {
        patch.default_vault_visibility = v;
      }
    }
    if (body.onboardingComplete === true || body.onboarding_complete === true) {
      patch.onboarding_complete = true;
    }
    if (body.pulsePublic === true || body.pulse_public === true) {
      patch.pulse_public = true;
    }
    if (body.pulsePublic === false || body.pulse_public === false) {
      patch.pulse_public = false;
    }
    if (Array.isArray(body.pinnedProjectIds)) {
      patch.pinned_project_ids = body.pinnedProjectIds.map(String).slice(0, 12);
    }
    if (Array.isArray(body.pinned_project_ids)) {
      patch.pinned_project_ids = body.pinned_project_ids.map(String).slice(0, 12);
    }

    const row = await updateProfileForUser(user.id, patch);
    const handle = isPlaceholderProfileHandle(row.handle) ? row.handle : row.handle;
    const hasBeta = await isBetaEngineerUser(user.id, user.email);

    const { sanitizeAvatarUrl } = await import("@/lib/profile/avatar-url");
    return jsonOk(request, {
      public: {
        handle: row.handle,
        displayName: row.display_name,
        bio: row.bio,
        tagline: row.tagline,
        avatarUrl: sanitizeAvatarUrl(row.avatar_url) ?? undefined,
        avatarObjectPosition: row.avatar_object_position,
        pulseNote: row.pulse_note || undefined,
      },
      private: {
        studioNote: row.studio_note,
        defaultVaultVisibility: row.default_vault_visibility,
        pulsePublic: row.pulse_public,
        pinnedProjectIds: row.pinned_project_ids ?? [],
      },
      publicUrl: `/u/${handle}`,
      onboardingComplete: row.onboarding_complete,
      hasBeta,
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "profile_update_failed",
      message: e instanceof Error ? e.message : "Could not update profile",
    });
  }
}
