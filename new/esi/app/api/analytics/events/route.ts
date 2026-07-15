import { getCurrentUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { insertAnalyticsEvent } from "@/lib/db/analytics";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { hostModelIdFromRequest } from "@/lib/ooo/host-model-pref";

const ALLOWED_EVENTS = new Set([
  "connect.succeeded",
  "connect.failed",
  "session.duration_minutes",
  "record.submitted",
  "land.completed",
  "land.wrong_reported",
  "history.panel.opened",
  "branch.forked",
  "branch.merged",
  "core.unreachable",
  "core.recovered",
]);

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  let body: { event?: string; props?: Record<string, unknown>; connector?: string };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const event = body.event?.trim();
  if (!event || !ALLOWED_EVENTS.has(event)) {
    return jsonError(request, 400, { code: "invalid_event", message: "Event not allowed" });
  }

  const sub = await fetchUserSubscription(user.id);
  const props: Record<string, unknown> = { ...(body.props ?? {}) };
  if (typeof props.host_model_id !== "string" || !String(props.host_model_id).trim()) {
    const fromHeader = hostModelIdFromRequest(request);
    if (fromHeader) props.host_model_id = fromHeader;
  }

  await insertAnalyticsEvent({
    user_id: user.id,
    event,
    props,
    subscription_status: sub?.status ?? null,
    invite_code_id: sub?.invite_code_id ?? null,
    connector: body.connector ?? "rhino",
  });

  return jsonOk(request, { ok: true });
}
