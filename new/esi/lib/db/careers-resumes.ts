import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { randomUUID } from "crypto";
import { objectStore } from "@/lib/storage/object-store";

export const CAREERS_RESUMES_BUCKET = "careers-resumes";
export const CAREERS_RESUME_MAX_BYTES = 5 * 1024 * 1024;

export const CAREERS_RESUME_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

const EXT_ALLOW = new Set(["pdf", "doc", "docx"]);

function requireAdminClient() {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");
  return admin;
}

function extFromFilename(filename: string): string | null {
  const m = filename.trim().toLowerCase().match(/\.([a-z0-9]+)$/);
  return m?.[1] ?? null;
}

export function detectCareersResumeMime(params: {
  contentType: string;
  filename: string;
}): string | null {
  const mime = params.contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (CAREERS_RESUME_MIME_TYPES.has(mime)) return mime;

  const ext = extFromFilename(params.filename);
  if (ext === "pdf") return "application/pdf";
  if (ext === "doc") return "application/msword";
  if (ext === "docx") {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  return null;
}

export function sanitizeCareersResumePath(raw: string): string | null {
  const path = raw.trim().replace(/^\/+/, "");
  if (!path.startsWith("resumes/")) return null;
  if (path.includes("..") || path.includes("\\")) return null;
  if (path.length > 400) return null;
  return path;
}

export async function uploadCareersResume(input: {
  bytes: ArrayBuffer | Uint8Array | Buffer;
  contentType: string;
  filename: string;
  applicationId?: string | null;
}): Promise<{ storage_path: string; content_type: string; bytes: number }> {
  const mime = detectCareersResumeMime({
    contentType: input.contentType,
    filename: input.filename,
  });
  if (!mime) {
    throw new Error("Resume must be a PDF, DOC, or DOCX file");
  }

  const extFromName = extFromFilename(input.filename);
  if (extFromName && !EXT_ALLOW.has(extFromName)) {
    throw new Error("Resume must be a PDF, DOC, or DOCX file");
  }

  const byteLength =
    "byteLength" in input.bytes ? input.bytes.byteLength : (input.bytes as Buffer).length;
  if (byteLength <= 0) throw new Error("Empty resume file");
  if (byteLength > CAREERS_RESUME_MAX_BYTES) {
    throw new Error("Resume must be 5 MB or smaller");
  }

  const ext = EXT_BY_MIME[mime] ?? extFromName ?? "pdf";
  const folder =
    (input.applicationId || "pending").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) ||
    "pending";
  const storagePath = `resumes/${folder}/${randomUUID()}.${ext}`;

  const admin = requireAdminClient();
  const { error } = await objectStore(CAREERS_RESUMES_BUCKET).upload(storagePath, input.bytes, {
    contentType: mime,
    upsert: false,
  });
  if (error) throw new Error(error.message);

  return {
    storage_path: storagePath,
    content_type: mime,
    bytes: byteLength,
  };
}

export async function createCareersResumeSignedUrl(
  storagePath: string,
  expiresInSeconds = 60 * 15,
): Promise<string | null> {
  const path = sanitizeCareersResumePath(storagePath);
  if (!path) return null;
  const admin = requireAdminClient();
  const { data, error } = await objectStore(CAREERS_RESUMES_BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}
