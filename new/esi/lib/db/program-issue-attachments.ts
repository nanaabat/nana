import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { randomUUID } from "crypto";
import { objectStore } from "@/lib/storage/object-store";
import {
  INSTAGRAM_IMAGE_MAX_BYTES,
  INSTAGRAM_MEDIA_MAX_PER_POST,
  INSTAGRAM_VIDEO_MAX_BYTES,
  isInstagramImageMime,
  isInstagramVideoMime,
  maxBytesForInstagramMime,
  normalizeMediaMime,
  validateInstagramMediaFile,
} from "@/lib/media/instagram-limits";

export const PROGRAM_ISSUE_FILES_BUCKET = "program-issue-files";
/** Shared media caps: images 8 MB, videos 100 MB. */
export const ISSUE_ATTACHMENT_IMAGE_MAX_BYTES = INSTAGRAM_IMAGE_MAX_BYTES;
export const ISSUE_ATTACHMENT_VIDEO_MAX_BYTES = INSTAGRAM_VIDEO_MAX_BYTES;
export const ISSUE_ATTACHMENT_OTHER_MAX_BYTES = 12 * 1024 * 1024;
export const ISSUE_ATTACHMENT_MAX_PER_ISSUE = INSTAGRAM_MEDIA_MAX_PER_POST;

export const ISSUE_ATTACHMENT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
]);

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "application/pdf": "pdf",
};

export type ProgramIssueAttachmentRow = {
  id: string;
  issue_id: string;
  uploader_user_id: string | null;
  uploader_email: string | null;
  storage_path: string;
  content_type: string;
  byte_size: number;
  original_filename: string | null;
  created_at: string;
  view_url?: string | null;
};

export const BETA_HUB_ATTACHMENTS_MIGRATION_HINT =
  "Apply migration 20260720120000_beta_hub_attachments.sql (program_issue_attachments + program-issue-files bucket).";

function isMissingTable(message: string): boolean {
  return /program_issue_attachments|program-issue-files|relation|does not exist|could not find the table/i.test(
    message,
  );
}

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

export function maxBytesForMime(mime: string): number {
  const normalized = normalizeMediaMime(mime);
  if (normalized === "application/pdf") return ISSUE_ATTACHMENT_OTHER_MAX_BYTES;
  const ig = maxBytesForInstagramMime(normalized);
  if (ig > 0) return ig;
  return ISSUE_ATTACHMENT_OTHER_MAX_BYTES;
}

export function sanitizeIssueAttachmentPath(raw: string): string | null {
  const path = raw.trim().replace(/^\/+/, "");
  if (!path.startsWith("attachments/")) return null;
  if (path.includes("..") || path.includes("\\")) return null;
  if (path.length > 400) return null;
  return path;
}

function mapAttachment(raw: Record<string, unknown>): ProgramIssueAttachmentRow {
  return {
    id: String(raw.id),
    issue_id: String(raw.issue_id),
    uploader_user_id: (raw.uploader_user_id as string | null) ?? null,
    uploader_email: (raw.uploader_email as string | null) ?? null,
    storage_path: String(raw.storage_path),
    content_type: String(raw.content_type),
    byte_size: Number(raw.byte_size ?? 0),
    original_filename: (raw.original_filename as string | null) ?? null,
    created_at: String(raw.created_at),
  };
}

export async function getIssueAttachmentsDbStatus(): Promise<
  "ready" | "missing" | "unconfigured"
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return "unconfigured";
  const { error } = await admin.from("program_issue_attachments").select("id").limit(1);
  if (error) {
    if (isMissingTable(error.message)) return "missing";
    return "missing";
  }
  return "ready";
}

export async function listIssueAttachments(
  issueId: string,
  opts?: { withUrls?: boolean },
): Promise<ProgramIssueAttachmentRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("program_issue_attachments")
    .select("*")
    .eq("issue_id", issueId)
    .order("created_at", { ascending: true });
  if (error) {
    if (isMissingTable(error.message)) return [];
    console.error("[program_issue_attachments] list", error.message);
    return [];
  }
  const rows = (data ?? []).map((r) => mapAttachment(r as Record<string, unknown>));
  if (!opts?.withUrls) return rows;
  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      view_url: await createIssueAttachmentSignedUrl(row.storage_path),
    })),
  );
}

export async function countIssueAttachments(issueId: string): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;
  const { count, error } = await admin
    .from("program_issue_attachments")
    .select("id", { count: "exact", head: true })
    .eq("issue_id", issueId);
  if (error) return 0;
  return count ?? 0;
}

export async function uploadProgramIssueAttachment(input: {
  issueId: string;
  bytes: ArrayBuffer;
  contentType: string;
  originalFilename?: string;
  uploaderUserId?: string | null;
  uploaderEmail?: string | null;
}): Promise<ProgramIssueAttachmentRow> {
  const mime = input.contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!ISSUE_ATTACHMENT_MIME_TYPES.has(mime)) {
    throw new Error("Attachment must be an image (JPEG/PNG/WebP/GIF), video (MP4/WebM/MOV), or PDF");
  }
  if (input.bytes.byteLength <= 0) throw new Error("Empty file");
  if (isInstagramImageMime(mime) || isInstagramVideoMime(mime)) {
    const validation = validateInstagramMediaFile({
      contentType: mime,
      byteSize: input.bytes.byteLength,
    });
    if (!validation.ok) throw new Error(validation.message);
  } else {
    const max = maxBytesForMime(mime);
    if (input.bytes.byteLength > max) {
      throw new Error("File must be 12 MB or smaller");
    }
  }

  const existing = await countIssueAttachments(input.issueId);
  if (existing >= ISSUE_ATTACHMENT_MAX_PER_ISSUE) {
    throw new Error(`At most ${ISSUE_ATTACHMENT_MAX_PER_ISSUE} attachments per report`);
  }

  const ext = EXT_BY_MIME[mime] ?? "bin";
  const folder = input.issueId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "pending";
  const storagePath = `attachments/${folder}/${randomUUID()}.${ext}`;

  const admin = requireAdminClient();
  const { error: uploadError } = await objectStore(PROGRAM_ISSUE_FILES_BUCKET)
    .upload(storagePath, input.bytes, { contentType: mime, upsert: false });
  if (uploadError) {
    if (isMissingTable(uploadError.message) || /bucket/i.test(uploadError.message)) {
      throw new Error(BETA_HUB_ATTACHMENTS_MIGRATION_HINT);
    }
    throw new Error(uploadError.message);
  }

  const { data, error } = await admin
    .from("program_issue_attachments")
    .insert({
      issue_id: input.issueId,
      uploader_user_id: input.uploaderUserId ?? null,
      uploader_email: input.uploaderEmail?.trim().toLowerCase() || null,
      storage_path: storagePath,
      content_type: mime,
      byte_size: input.bytes.byteLength,
      original_filename: input.originalFilename?.trim().slice(0, 240) || null,
    })
    .select("*")
    .single();

  if (error) {
    await objectStore(PROGRAM_ISSUE_FILES_BUCKET).remove([storagePath]);
    if (isMissingTable(error.message)) {
      throw new Error(BETA_HUB_ATTACHMENTS_MIGRATION_HINT);
    }
    throw new Error(error.message);
  }

  return mapAttachment(data as Record<string, unknown>);
}

export async function createIssueAttachmentSignedUrl(
  storagePath: string,
  expiresInSeconds = 60 * 15,
): Promise<string | null> {
  const path = sanitizeIssueAttachmentPath(storagePath);
  if (!path) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await objectStore(PROGRAM_ISSUE_FILES_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function listAttachmentCountsByIssueIds(
  issueIds: string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (!issueIds.length) return map;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return map;
  const { data, error } = await admin
    .from("program_issue_attachments")
    .select("issue_id")
    .in("issue_id", issueIds)
    .limit(5000);
  if (error) return map;
  for (const row of data ?? []) {
    const id = String(row.issue_id);
    map.set(id, (map.get(id) ?? 0) + 1);
  }
  return map;
}
