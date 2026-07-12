import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";
import {
  etInstantForHour,
  markTestStationDone,
  verifyTestStationToken,
} from "@/lib/beta/test-station";
import { etParts } from "@/lib/issues/et-time";
import {
  consumeBearerToken,
  isBearerTokenConsumed,
} from "@/lib/security/consumed-bearer";

/** Mark-done is POST-only so email prefetch / link scanners cannot burn the token. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("t")?.trim() || "";
  if (!token) {
    const body = (await request.json().catch(() => null)) as { t?: string } | null;
    token = body?.t?.trim() || "";
  }
  if (!token) {
    return jsonError(request, 400, {
      code: "missing_token",
      message: "Missing done token.",
    });
  }

  if (await isBearerTokenConsumed(token)) {
    return jsonOk(request, {
      ok: true,
      marked: 0,
      already_done: true,
      message: "Already marked done.",
    });
  }

  const payload = verifyTestStationToken(token);
  if (!payload) {
    return jsonError(request, 401, {
      code: "invalid_token",
      message: "This mark-done link is invalid or expired.",
    });
  }

  const profile = await getTesterProfileByEmail(payload.email);
  const weekday = etParts(etInstantForHour(payload.etDate, 12)).weekday;
  const dayWindows = (profile?.test_windows ?? []).filter(
    (w) => w.weekday === weekday,
  );

  const result = await markTestStationDone({
    email: payload.email,
    etDate: payload.etDate,
    hour: payload.hour,
    betaRequestId: payload.betaRequestId ?? profile?.beta_request_id,
    windows: payload.hour == null ? dayWindows : undefined,
  });

  if (!result.marked) {
    return jsonError(request, 502, {
      code: "mark_failed",
      message: "Could not mark testing done. Try again or reply to the email.",
    });
  }

  await consumeBearerToken({
    rawToken: token,
    purpose: "test_station_done",
    expiresAtUnixSec: payload.exp,
  });

  return jsonOk(request, {
    ok: true,
    marked: result.marked,
    email: payload.email,
    et_date: payload.etDate,
    hour: payload.hour,
  });
}
