import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { recordContentReport } from "@/lib/db/content-moderation";

const REASONS = new Set(["spam", "harassment", "ip", "other"]);
const TARGET_KINDS = new Set(["moment", "profile", "comment"]);

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      targetKind?: string;
      targetId?: string;
      reason?: string;
      note?: string;
    };
    const targetKind = String(body.targetKind ?? "").trim() as "moment" | "profile" | "comment";
    const targetId = String(body.targetId ?? "").trim();
    const reason = String(body.reason ?? "other").trim() as "spam" | "harassment" | "ip" | "other";

    if (!TARGET_KINDS.has(targetKind) || !targetId) {
      return jsonError(request, 400, {
        code: "invalid_report",
        message: "targetKind and targetId required",
      });
    }
    if (!REASONS.has(reason)) {
      return jsonError(request, 400, { code: "invalid_reason", message: "Invalid reason" });
    }

    await recordContentReport({
      reporterUserId: user.id,
      targetKind,
      targetId,
      reason,
      note: body.note,
    });

    return jsonOk(request, { ok: true });
  } catch (e) {
    return jsonError(request, 503, {
      code: "report_failed",
      message: e instanceof Error ? e.message : "Could not submit report",
    });
  }
}
