import { randomUUID } from "crypto";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { objectStore } from "@/lib/storage/object-store";
import {
  extensionForInstagramMime,
  INSTAGRAM_MEDIA_MAX_PER_POST,
  validateInstagramMediaFile,
} from "@/lib/media/instagram-limits";

export const BETA_LOUNGE_MEDIA_BUCKET = "beta-lounge-media";

export const BETA_LOUNGE_ATTACHMENTS_MIGRATION_HINT =
  "Apply migration 20260806120000_beta_lounge_attachments.sql (beta_lounge_attachments + beta-lounge-media bucket).";

export type LoungeAttachmentMessageKind = "thread" | "reply" | "dm";

export type BetaLoungeAttachmentRow = {
  id: string;
  message_id: string;
  message_kind: LoungeAttachmentMessageKind;
  uploader_user_id: string | null;
  uploader_email: string | null;
  storage_path: string;
  content_type: string;
  byte_size: number;
  original_filename: string | null;
  created_at: string;
  view_url?: string | null;
};

export type LoungePendingMediaRef = {
  storage_path: string;
  content_type: string;
  byte_size: number;
  original_filename?: string | null;
};

function isMissingTable(message: string): boolean {
  return /beta_lounge_attachments|beta-lounge-media|relation|does not exist|could not find the table/i.test(
    message,
  );
}

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

function mapAttachment(raw: Record<string, unknown>): BetaLoungeAttachmentRow {
  return {
    id: String(raw.id),
    message_id: String(raw.message_id),
    message_kind: String(raw.message_kind) as LoungeAttachmentMessageKind,
    uploader_user_id: (raw.uploader_user_id as string | null) ?? null,
    uploader_email: (raw.uploader_email as string | null) ?? null,
    storage_path: String(raw.storage_path),
    content_type: String(raw.content_type),
    byte_size: Number(raw.byte_size ?? 0),
    original_filename: (raw.original_filename as string | null) ?? null,
    created_at: String(raw.created_at),
  };
}

export function loungeMediaUserFolder(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "user";
}

export function sanitizeLoungeMediaPath(raw: string, userId: string): string | null {
  const path = raw.trim().replace(/^\/+/, "");
  const prefix = `uploads/${loungeMediaUserFolder(userId)}/`;
  if (!path.startsWith(prefix)) return null;
  if (path.includes("..") || path.includes("\\")) return null;
  if (path.length > 400) return null;
  return path;
}

export async function getBetaLoungeAttachmentsDbStatus(): Promise<
  "ready" | "missing" | "unconfigured"
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "unconfigured";
  const { error } = await admin.from("beta_lounge_attachments").select("id").limit(1);
  if (error) {
    if (isMissingTable(error.message)) return "missing";
    return "missing";
  }
  return "ready";
}

/** Create a signed upload URL so the client can PUT bytes (bypasses Vercel body limits). */
export async function createLoungeMediaUploadSlot(input: {
  userId: string;
  contentType: string;
  byteSize: number;
  originalFilename?: string | null;
}): Promise<{
  bucket: string;
  storage_path: string;
  signedUrl: string;
  token: string;
  content_type: string;
  byte_size: number;
}> {
  const validation = validateInstagramMediaFile({
    contentType: input.contentType,
    byteSize: input.byteSize,
  });
  if (!validation.ok) throw new Error(validation.message);

  const ext = extensionForInstagramMime(validation.mime) ?? "bin";
  const storagePath = `uploads/${loungeMediaUserFolder(input.userId)}/${randomUUID()}.${ext}`;

  const admin = requireAdminClient();
  const { data: signed, error: signErr } = await objectStore(BETA_LOUNGE_MEDIA_BUCKET)
    .createSignedUploadUrl(storagePath, { upsert: false });

  if (signErr || !signed?.signedUrl || !signed?.token) {
    if (signErr && (isMissingTable(signErr.message) || /bucket/i.test(signErr.message))) {
      throw new Error(BETA_LOUNGE_ATTACHMENTS_MIGRATION_HINT);
    }
    throw new Error(signErr?.message || "Could not create signed upload URL");
  }

  return {
    bucket: BETA_LOUNGE_MEDIA_BUCKET,
    storage_path: storagePath,
    signedUrl: signed.signedUrl,
    token: signed.token,
    content_type: validation.mime,
    byte_size: input.byteSize,
  };
}

export async function createLoungeAttachmentSignedUrl(
  storagePath: string,
  expiresInSeconds = 60 * 30,
): Promise<string | null> {
  const path = storagePath.trim().replace(/^\/+/, "");
  if (!path.startsWith("uploads/") || path.includes("..") || path.includes("\\")) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await objectStore(BETA_LOUNGE_MEDIA_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

async function assertObjectExists(storagePath: string): Promise<void> {
  const admin = requireAdminClient();
  const { data, error } = await objectStore(BETA_LOUNGE_MEDIA_BUCKET)
    .createSignedUrl(storagePath, 60);
  if (error || !data?.signedUrl) {
    if (error && (isMissingTable(error.message) || /bucket/i.test(error.message))) {
      throw new Error(BETA_LOUNGE_ATTACHMENTS_MIGRATION_HINT);
    }
    throw new Error("Uploaded media not found. Upload the file before sending.");
  }
}

export async function attachLoungeMessageMedia(input: {
  messageId: string;
  messageKind: LoungeAttachmentMessageKind;
  uploaderUserId: string;
  uploaderEmail: string;
  media: LoungePendingMediaRef[];
}): Promise<BetaLoungeAttachmentRow[]> {
  if (input.media.length > INSTAGRAM_MEDIA_MAX_PER_POST) {
    throw new Error(
      `At most ${INSTAGRAM_MEDIA_MAX_PER_POST} images/videos per message`,
    );
  }

  const rows: BetaLoungeAttachmentRow[] = [];
  const admin = requireAdminClient();

  for (const item of input.media) {
    const validation = validateInstagramMediaFile({
      contentType: item.content_type,
      byteSize: item.byte_size,
    });
    if (!validation.ok) throw new Error(validation.message);

    const path = sanitizeLoungeMediaPath(item.storage_path, input.uploaderUserId);
    if (!path) throw new Error("Invalid media path");

    await assertObjectExists(path);

    const { data, error } = await admin
      .from("beta_lounge_attachments")
      .insert({
        message_id: input.messageId,
        message_kind: input.messageKind,
        uploader_user_id: input.uploaderUserId,
        uploader_email: input.uploaderEmail.trim().toLowerCase(),
        storage_path: path,
        content_type: validation.mime,
        byte_size: item.byte_size,
        original_filename: item.original_filename?.trim().slice(0, 240) || null,
      })
      .select("*")
      .single();

    if (error) {
      if (isMissingTable(error.message)) throw new Error(BETA_LOUNGE_ATTACHMENTS_MIGRATION_HINT);
      throw new Error(error.message);
    }
    rows.push(mapAttachment(data as Record<string, unknown>));
  }

  return rows;
}

export async function listLoungeAttachmentsForMessages(
  messageIds: string[],
  opts?: { withUrls?: boolean },
): Promise<Map<string, BetaLoungeAttachmentRow[]>> {
  const map = new Map<string, BetaLoungeAttachmentRow[]>();
  if (!messageIds.length) return map;

  const admin = createSupabaseServiceRoleClient();
  if (!admin) return map;

  const { data, error } = await admin
    .from("beta_lounge_attachments")
    .select("*")
    .in("message_id", messageIds)
    .order("created_at", { ascending: true })
    .limit(5000);

  if (error) {
    if (isMissingTable(error.message)) return map;
    console.error("[beta_lounge_attachments] list", error.message);
    return map;
  }

  for (const raw of data ?? []) {
    const row = mapAttachment(raw as Record<string, unknown>);
    const list = map.get(row.message_id) ?? [];
    list.push(row);
    map.set(row.message_id, list);
  }

  if (!opts?.withUrls) return map;

  const allRows = [...map.values()].flat();
  const paths = allRows.map((row) => row.storage_path);
  const urlByPath = new Map<string, string | null>();

  if (paths.length) {
    const { data: signed, error: signErr } = await objectStore(BETA_LOUNGE_MEDIA_BUCKET)
      .createSignedUrls(paths, 60 * 60);
    if (!signErr && signed) {
      for (const item of signed) {
        const path = String(item.path ?? "");
        if (path) urlByPath.set(path, item.signedUrl ?? null);
      }
    } else {
      // Fallback: sign one-by-one if batch API is unavailable.
      await Promise.all(
        paths.map(async (path) => {
          urlByPath.set(path, await createLoungeAttachmentSignedUrl(path, 60 * 60));
        }),
      );
    }
  }

  const withUrls = new Map<string, BetaLoungeAttachmentRow[]>();
  for (const [messageId, list] of map) {
    withUrls.set(
      messageId,
      list.map((row) => ({
        ...row,
        view_url: urlByPath.get(row.storage_path) ?? null,
      })),
    );
  }
  return withUrls;
}

/** Server-side upload used by tests and small-file fallbacks. */
export async function uploadLoungeMediaBytes(input: {
  userId: string;
  bytes: ArrayBuffer;
  contentType: string;
  originalFilename?: string | null;
}): Promise<LoungePendingMediaRef> {
  const validation = validateInstagramMediaFile({
    contentType: input.contentType,
    byteSize: input.bytes.byteLength,
  });
  if (!validation.ok) throw new Error(validation.message);

  const ext = extensionForInstagramMime(validation.mime) ?? "bin";
  const storagePath = `uploads/${loungeMediaUserFolder(input.userId)}/${randomUUID()}.${ext}`;

  const admin = requireAdminClient();
  const { error: uploadError } = await objectStore(BETA_LOUNGE_MEDIA_BUCKET)
    .upload(storagePath, input.bytes, { contentType: validation.mime, upsert: false });

  if (uploadError) {
    if (isMissingTable(uploadError.message) || /bucket/i.test(uploadError.message)) {
      throw new Error(BETA_LOUNGE_ATTACHMENTS_MIGRATION_HINT);
    }
    throw new Error(uploadError.message);
  }

  return {
    storage_path: storagePath,
    content_type: validation.mime,
    byte_size: input.bytes.byteLength,
    original_filename: input.originalFilename?.trim().slice(0, 240) || null,
  };
}
