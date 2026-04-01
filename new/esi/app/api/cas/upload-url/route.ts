import { handleCasUploadPresign } from "@/lib/cas/presign-handler";

/** @deprecated Prefer POST /api/cas/presign (same handler). Kept for older clients. */
export const POST = handleCasUploadPresign;
