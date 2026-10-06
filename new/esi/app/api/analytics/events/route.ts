import { getCurrentUser } from "@/lib/auth/session";
import { ALLOWED_ANALYTICS_EVENTS, normalizeCommandName } from "@/lib/analytics/allowed-events";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { insertAnalyticsEvent } from "@/lib/db/analytics";
import { isConsentGatedEvent } from "@/lib/doud/ux-consent";
import { geometryIndexFromEvent, isCampusGeometryEvent } from "@/lib/doud-campus/geometry-index";
import { campusTermsCoverUser } from "@/lib/db/doud-campus-cover";
import { recordCampusGeometryBuild } from "@/lib/db/doud-campus-geometry";
import { getDoudUxConsent } from "@/lib/db/doud-ux-consent";
import { recordMnemBurnFromAnalyticsEvent } from "@/lib/db/mnem-burns";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { hostModelIdFromRequest } from "@/lib/ooo/host-model-pref";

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
  if (!event || !ALLOWED_ANALYTICS_EVENTS.has(event)) {
    return jsonError(request, 400, { code: "invalid_event", message: "Event not allowed" });
  }

  const campusCover = await campusTermsCoverUser({ id: user.id, email: user.email });
  if (isConsentGatedEvent(event)) {
    const consent = await getDoudUxConsent(user.id);
    if (consent?.opted_in !== true && !campusCover) {
      return jsonOk(request, { ok: true, skipped: "no_ux_consent" });
    }
  }

  const sub = await fetchUserSubscription(user.id);
  const props: Record<string, unknown> = { ...(body.props ?? {}) };
  if (typeof props.host_model_id !== "string" || !String(props.host_model_id).trim()) {
    const fromHeader = hostModelIdFromRequest(request);
    if (fromHeader) props.host_model_id = fromHeader;
  }

  const connector = body.connector ?? "rhino";
  const common = {
    user_id: user.id,
    props,
    subscription_status: sub?.status ?? null,
    invite_code_id: sub?.invite_code_id ?? null,
    connector,
  };

  let primaryEventId: string | null = null;
  try {
    primaryEventId = await insertAnalyticsEvent({
      ...common,
      event,
    });

    if (event !== "command.used") {
      const cmd = normalizeCommandName(props.command);
      if (cmd) {
        await insertAnalyticsEvent({
          ...common,
          event: "command.used",
          props: {
            command: cmd,
            source: event,
            host_model_id: props.host_model_id,
          },
        });
      }
    }
  } catch (err) {
    console.error("[analytics/events] insert", err);
  }

  await recordMnemBurnFromAnalyticsEvent({
    userId: user.id,
    email: user.email,
    event,
    props,
  }).catch((err) => {
    console.error("[analytics/events] mnem burn", err);
  });

  if (isCampusGeometryEvent(event)) {
    const draft = geometryIndexFromEvent({ event, connector, props });
    if (draft) {
      await recordCampusGeometryBuild({
        userId: user.id,
        draft,
        sourceKey: primaryEventId ? `analytics:${primaryEventId}` : null,
      }).catch((err) => {
        console.error("[analytics/events] campus geometry", err);
      });
    }
  }

  return jsonOk(request, { ok: true });
}
