import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";
import {
  etInstantForHour,
  markTestStationDone,
  verifyTestStationToken,
} from "@/lib/beta/test-station";
import { etParts } from "@/lib/issues/et-time";

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("t")?.trim() || "";
  if (!token && request.method === "POST") {
    const body = (await request.json().catch(() => null)) as {
      t?: string;
    } | null;
    token = body?.t?.trim() || "";
  }
  if (!token) {
    return jsonError(request, 400, {
      code: "missing_token",
      message: "Missing done token.",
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

  return jsonOk(request, {
    ok: true,
    marked: result.marked,
    email: payload.email,
    et_date: payload.etDate,
    hour: payload.hour,
  });
}
