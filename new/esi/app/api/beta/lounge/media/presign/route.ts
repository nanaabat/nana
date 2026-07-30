import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getBetaLoungeUserOrNull } from "@/lib/beta/require-lounge-access";
import { assertChatRateLimit, ChatRateLimitError } from "@/lib/chat/rate-limit";
import {
  BETA_LOUNGE_ATTACHMENTS_MIGRATION_HINT,
  createLoungeMediaUploadSlot,
  getBetaLoungeAttachmentsDbStatus,
} from "@/lib/db/beta-lounge-attachments";
import { INSTAGRAM_VIDEO_MAX_BYTES, validateInstagramMediaFile } from "@/lib/media/instagram-limits";

export const maxDuration = 60;

/** POST /api/beta/lounge/media/presign — signed upload slot for lounge images/videos. */
export async function POST(request: Request) {
  try {
    const originBlock = assertSameOrigin(request);
    if (originBlock) return originBlock;

    const user = await getBetaLoungeUserOrNull();
    if (!user?.email) {
      return jsonError(request, 403, {
        code: "beta_required",
        message: "Active beta membership required",
      });
    }

    const dbStatus = await getBetaLoungeAttachmentsDbStatus();
    if (dbStatus !== "ready") {
      return jsonError(request, 503, {
        code: "media_unavailable",
        message:
          dbStatus === "unconfigured"
            ? "Media storage is not configured (SUPABASE_SERVICE_ROLE_KEY missing on server)."
            : BETA_LOUNGE_ATTACHMENTS_MIGRATION_HINT,
      });
    }

    let body: {
      content_type?: string;
      byte_size?: number;
      original_filename?: string;
    };
    try {
      body = await request.json();
    } catch {
      return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
    }

    const contentType = String(body.content_type ?? "");
    const byteSize = Number(body.byte_size ?? 0);
    if (byteSize > INSTAGRAM_VIDEO_MAX_BYTES) {
      return jsonError(request, 400, {
        code: "file_too_large",
        message: "File must be 100 MB or smaller (Instagram limit)",
      });
    }

    const validation = validateInstagramMediaFile({ contentType, byteSize });
    if (!validation.ok) {
      return jsonError(request, 400, { code: "validation_error", message: validation.message });
    }

    assertChatRateLimit(`beta-lounge-media:${user.id}`);

    const slot = await createLoungeMediaUploadSlot({
      userId: user.id,
      contentType: validation.mime,
      byteSize,
      originalFilename: body.original_filename,
    });

    return jsonOk(request, {
      ok: true,
      bucket: slot.bucket,
      storage_path: slot.storage_path,
      signedUrl: slot.signedUrl,
      token: slot.token,
      content_type: slot.content_type,
      byte_size: slot.byte_size,
    });
  } catch (e) {
    if (e instanceof ChatRateLimitError) {
      return jsonError(request, 429, { code: "rate_limited", message: e.message });
    }
    return jsonError(request, 400, {
      code: "presign_failed",
      message: e instanceof Error ? e.message : "Could not prepare upload",
    });
  }
}
