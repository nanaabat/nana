import { jsonError } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { filterMomentsForViewer } from "@/lib/db/profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  mediaUrlCandidates,
  parseMediaStorageParts,
  resolveMomentForMediaAccess,
  resolveProfileAvatarForMediaAccess,
} from "@/lib/media/ii1-media-access";
import {
  decodeIi1S3MediaRef,
  ii1MediaS3Configured,
  isIi1S3MediaRef,
  signedIi1S3MediaGetUrl,
} from "@/lib/media/ii1-s3-media";
import { decodeMomentMediaRef } from "@/lib/media/moment-media-ref";
import { objectStore } from "@/lib/storage/object-store";

const BUCKET = "moment-media";

/** Redirect to a short-lived signed URL for Supabase moment-media or II.I S3 objects. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const path = url.searchParams.get("path")?.trim();
  if (!path || path.includes("..")) {
    return jsonError(request, 400, { code: "invalid_path", message: "Invalid media path" });
  }

  const s3Ref = isIi1S3MediaRef(path);
  const storagePath = s3Ref
    ? decodeIi1S3MediaRef(path)
    : decodeMomentMediaRef(path.startsWith("mm:") ? path : `mm:${path}`);
  const parts = parseMediaStorageParts(storagePath);
  if (!parts) {
    return jsonError(request, 400, { code: "invalid_path", message: "Invalid media path" });
  }

  const { ownerUserId, folderId } = parts;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(request, 503, { code: "storage_unavailable", message: "Storage unavailable" });
  }

  const viewer = await getCurrentUser();
  const candidates = mediaUrlCandidates(path, storagePath);
  const moment = await resolveMomentForMediaAccess(admin, ownerUserId, folderId, candidates);

  if (!moment) {
    // Avatars share the process-media bucket layout but are not moment-linked.
    // Public profile chrome: any viewer who can see the avatar URL may load the bytes.
    const isAvatar = await resolveProfileAvatarForMediaAccess(
      admin,
      ownerUserId,
      storagePath,
      candidates,
    );
    if (isAvatar) {
      return redirectToObject(request, s3Ref, storagePath);
    }
    // Pending upload / Line attach not yet on a visible post: owner only.
    if (viewer?.id === ownerUserId) {
      return redirectToObject(request, s3Ref, storagePath);
    }
    // Line DM image attach: any signed-in participant can load peer's line-attach objects.
    if (
      viewer &&
      parts.folderId === "line-attach" &&
      storagePath.includes("/line-attach/")
    ) {
      return redirectToObject(request, s3Ref, storagePath);
    }
    // Vault Trace overlays on public Verse comments (owner folder /vault-trace/).
    if (storagePath.includes("/vault-trace/")) {
      return redirectToObject(request, s3Ref, storagePath);
    }
    return jsonError(request, 404, { code: "not_found", message: "Media not found" });
  }

  // Do not require moment.user_id === path owner. Collab / fork objects live under
  // another user's folder while the visible post (and its visibility) is the gate.

  if (viewer?.id !== moment.user_id && viewer?.id !== ownerUserId) {
    const visibility = String(moment.visibility ?? "public");
    if (visibility === "private") {
      return jsonError(request, 403, { code: "forbidden", message: "Private media" });
    }
    if (visibility !== "public" && viewer) {
      const filtered = filterMomentsForViewer(
        [
          {
            id: moment.id,
            kind: "media",
            visibility: visibility as "followers" | "friends",
            caption: "",
            createdAt: new Date().toISOString(),
          },
        ],
        {
          ownerUserId: moment.user_id,
          viewerUserId: viewer.id,
          viewerFollowing: false,
          viewerIsFriend: false,
        },
      );
      if (filtered.length === 0) {
        return jsonError(request, 403, { code: "forbidden", message: "Media not available" });
      }
    } else if (visibility !== "public") {
      return jsonError(request, 401, { code: "unauthorized", message: "Sign in to view" });
    }
  }

  return redirectToObject(request, s3Ref, storagePath);
}

async function signedPlayUrl(s3Ref: boolean, storagePath: string): Promise<string | null> {
  if (s3Ref) {
    if (!ii1MediaS3Configured()) return null;
    try {
      return await signedIi1S3MediaGetUrl(storagePath);
    } catch {
      return null;
    }
  }
  const storage = createSupabaseServiceRoleClient();
  if (!storage) return null;
  const { data, error } = await objectStore(BUCKET).createSignedUrl(storagePath, 60 * 15);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

async function redirectToObject(request: Request, s3Ref: boolean, storagePath: string) {
  const signedUrl = await signedPlayUrl(s3Ref, storagePath);
  if (!signedUrl) {
    return jsonError(request, 404, { code: "not_found", message: "Media not found" });
  }
  if (new URL(request.url).searchParams.get("play") === "1") {
    return Response.json(
      { playUrl: signedUrl },
      { headers: { "Cache-Control": "private, max-age=60" } },
    );
  }
  return Response.redirect(signedUrl, 302);
}
