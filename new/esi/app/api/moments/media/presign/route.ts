import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { ChatRateLimitError, assertChatRateLimit } from "@/lib/chat/rate-limit";
import {
  INSTAGRAM_IMAGE_MAX_BYTES,
  INSTAGRAM_VIDEO_MAX_BYTES,
  validateInstagramMediaFile,
} from "@/lib/media/instagram-limits";
import { II1_LANE_MEDIA_MAX, formatIi1ProcessMediaHint } from "@/lib/media/ii1-process-media";
import {
  encodeIi1S3MediaRef,
  ii1MediaS3Configured,
  ii1S3MediaObjectKey,
  signedIi1S3MediaPutUrl,
} from "@/lib/media/ii1-s3-media";

export const maxDuration = 60;

/** GET /api/moments/media/presign: whether browser PUT to S3 is available. */
export async function GET(request: Request) {
  return jsonOk(request, {
    s3: ii1MediaS3Configured(),
    imageMaxBytes: INSTAGRAM_IMAGE_MAX_BYTES,
    videoMaxBytes: INSTAGRAM_VIDEO_MAX_BYTES,
    laneMax: II1_LANE_MEDIA_MAX,
    hint: formatIi1ProcessMediaHint(),
  });
}

/** POST /api/moments/media/presign: signed S3 PUT for II.I process media. */
export async function POST(request: Request) {
  try {
    const originBlock = assertSameOrigin(request);
    if (originBlock) return originBlock;

    const user = await getCurrentUser();
    if (!user) {
      return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
    }

    if (!ii1MediaS3Configured()) {
      return jsonError(request, 503, {
        code: "s3_unconfigured",
        message: "II.I media S3 is not configured on this host",
      });
    }

    let body: {
      content_type?: string;
      byte_size?: number;
      original_filename?: string;
      moment_id?: string;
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
        message: "File must be 100 MB or smaller",
      });
    }

    const validation = validateInstagramMediaFile({ contentType, byteSize });
    if (!validation.ok) {
      return jsonError(request, 400, { code: "validation_error", message: validation.message });
    }

    assertChatRateLimit(`ii1-media:${user.id}`, 80);

    const momentId =
      typeof body.moment_id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(body.moment_id.trim())
        ? body.moment_id.trim()
        : `pending-${crypto.randomUUID()}`;

    const objectKey = ii1S3MediaObjectKey({
      userId: user.id,
      momentId,
      contentType: validation.mime,
      filename: `${crypto.randomUUID()}-${body.original_filename ?? "media"}`,
    });

    const signedUrl = await signedIi1S3MediaPutUrl({
      objectKey,
      contentType: validation.mime,
    });

    return jsonOk(request, {
      ok: true,
      signedUrl,
      objectKey,
      mediaRef: encodeIi1S3MediaRef(objectKey),
      content_type: validation.mime,
      byte_size: byteSize,
    });
  } catch (e) {
    if (e instanceof ChatRateLimitError) {
      return jsonError(request, 429, {
        code: "rate_limited",
        message: "Too many uploads, wait a moment.",
      });
    }
    return jsonError(request, 400, {
      code: "presign_failed",
      message: e instanceof Error ? e.message : "Could not prepare upload",
    });
  }
}
