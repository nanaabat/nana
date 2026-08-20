import { jsonError } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { filterMomentsForViewer } from "@/lib/db/profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  decodeIi1S3MediaRef,
  ii1MediaS3Configured,
  isIi1S3MediaRef,
  signedIi1S3MediaGetUrl,
} from "@/lib/media/ii1-s3-media";
import { decodeMomentMediaRef } from "@/lib/media/moment-media-ref";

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
  const parts = storagePath.split("/");
  if (parts.length < 3) {
    return jsonError(request, 400, { code: "invalid_path", message: "Invalid media path" });
  }

  const ownerUserId = parts[0]!;
  const momentId = parts[1]!;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(request, 503, { code: "storage_unavailable", message: "Storage unavailable" });
  }

  const viewer = await getCurrentUser();
  const { data: moment, error: mErr } = await admin
    .from("esi_profile_moments")
    .select("id, user_id, visibility")
    .eq("id", momentId)
    .maybeSingle();
  if (mErr || !moment) {
    return jsonError(request, 404, { code: "not_found", message: "Media not found" });
  }
  if (String(moment.user_id) !== ownerUserId) {
    return jsonError(request, 404, { code: "not_found", message: "Media not found" });
  }

  if (viewer?.id !== ownerUserId) {
    const visibility = String(moment.visibility ?? "public");
    if (visibility === "private") {
      return jsonError(request, 403, { code: "forbidden", message: "Private media" });
    }
    if (visibility !== "public" && viewer) {
      const filtered = filterMomentsForViewer(
        [
          {
            id: momentId,
            kind: "media",
            visibility: visibility as "followers" | "friends",
            caption: "",
            createdAt: new Date().toISOString(),
          },
        ],
        {
          ownerUserId,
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

  if (s3Ref) {
    if (!ii1MediaS3Configured()) {
      return jsonError(request, 503, { code: "storage_unavailable", message: "Storage unavailable" });
    }
    try {
      const signedUrl = await signedIi1S3MediaGetUrl(storagePath);
      return Response.redirect(signedUrl, 302);
    } catch {
      return jsonError(request, 404, { code: "not_found", message: "Media not found" });
    }
  }

  const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(storagePath, 60 * 15);
  if (error || !data?.signedUrl) {
    return jsonError(request, 404, { code: "not_found", message: "Media not found" });
  }

  return Response.redirect(data.signedUrl, 302);
}
