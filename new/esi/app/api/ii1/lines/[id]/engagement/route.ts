import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getLineEngagementForViewer,
  recordLineViewSafe,
  setLineLove,
  setLineOmg,
  setLineRepost,
  setLineSave,
} from "@/lib/db/ii1-line-engagement";
import { getShippedLineById } from "@/lib/db/ii1-lines";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const { id } = await params;
  const line = await getShippedLineById(id);
  if (!line) {
    return jsonError(request, 404, { code: "not_found", message: "Line not found" });
  }
  void recordLineViewSafe(id);
  const map = await getLineEngagementForViewer([id], user.id);
  return jsonOk(request, { engagement: map.get(id) ?? null });
}

export async function POST(request: Request, { params }: Params) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const { id } = await params;
  const line = await getShippedLineById(id);
  if (!line) {
    return jsonError(request, 404, { code: "not_found", message: "Line not found" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  try {
    if (body.love != null) {
      await setLineLove(id, user.id, Boolean(body.love));
    }
    if (body.omg != null) {
      await setLineOmg(id, user.id, Boolean(body.omg));
    }
    if (body.repost != null) {
      await setLineRepost(id, user.id, Boolean(body.repost));
    }
    if (body.save != null) {
      await setLineSave(id, user.id, Boolean(body.save));
    }
    const map = await getLineEngagementForViewer([id], user.id);
    return jsonOk(request, { engagement: map.get(id) ?? null });
  } catch (e) {
    return jsonError(request, 503, {
      code: "engagement_failed",
      message: e instanceof Error ? e.message : "Could not update engagement",
    });
  }
}
