import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getTesterProfileByEmail,
  updateTesterWindows,
  upsertTesterProfile,
  pauseTesterPrompts,
} from "@/lib/db/beta-tester-profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { TestWindow } from "@/lib/beta/join-beta-program";
import { verifyIssueFormToken } from "@/lib/issues/form-token";
import { assertIssueCareWriteRateLimit } from "@/lib/issues/rate-limit";
import { insertCheckin } from "@/lib/db/program-issues";
import { isCheckinResponse } from "@/lib/issues/types";

function parseWindows(raw: unknown): TestWindow[] | null {
  if (!Array.isArray(raw)) return null;
  const out: TestWindow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const w = item as { weekday?: unknown; hour?: unknown };
    const weekday = Number(w.weekday);
    const hour = Number(w.hour);
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 5) continue;
    if (!Number.isInteger(hour) || hour < 9 || hour > 20) continue;
    out.push({ weekday, hour });
  }
  return out;
}

/** Identity from form token or session only — never trust body.email. */
async function resolveEmail(body: Record<string, unknown>) {
  const token = typeof body.token === "string" ? body.token : "";
  const tokenPayload = token ? verifyIssueFormToken(token) : null;
  const user = await getCurrentUser();
  const userEmail = user?.email?.trim().toLowerCase() || "";
  const email = tokenPayload?.email || userEmail;
  return { email, tokenPayload, user, userEmail };
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.email) {
    return jsonError(request, 401, { code: "auth_required", message: "Sign in required" });
  }
  const profile = await getTesterProfileByEmail(user.email);
  return jsonOk(request, {
    ok: true,
    profile: profile ?? {
      email: user.email.toLowerCase(),
      name: null,
      test_windows: [],
      prompts_paused_until: null,
    },
  });
}

export async function PATCH(request: Request) {
  if (!assertIssueCareWriteRateLimit({ request, kind: "hours", ipMaxPerMinute: 30 })) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many requests — try again shortly",
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const { email, user, userEmail } = await resolveEmail(body);
  if (!userEmail) {
    return jsonError(request, 401, {
      code: "auth_required",
      message: "Sign in to change hours",
    });
  }
  if (!email || userEmail !== email) {
    return jsonError(request, 403, {
      code: "email_mismatch",
      message: "Sign in with the same email as your report link",
    });
  }

  if (
    !assertIssueCareWriteRateLimit({
      request,
      kind: "hours",
      email,
      emailOnly: true,
      emailMaxPerMinute: 15,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many hour updates — try again shortly",
    });
  }

  const windows = parseWindows(body.testWindows);
  if (!windows || windows.length < 1) {
    return jsonError(request, 400, {
      code: "test_windows_required",
      message: "Pick at least one test hour",
    });
  }

  let profile = await getTesterProfileByEmail(email);
  if (!profile) {
    const admin = createSupabaseServiceRoleClient();
    let betaRequestId: string | null = null;
    if (admin) {
      const { data } = await admin
        .from("beta_code_requests")
        .select("id")
        .eq("email", email)
        .eq("status", "accepted")
        .maybeSingle();
      betaRequestId = data ? String(data.id) : null;
    }
    profile = await upsertTesterProfile({
      email,
      userId: user?.id ?? null,
      betaRequestId,
      testWindows: windows,
    });
  } else {
    profile = await updateTesterWindows({ email, testWindows: windows });
  }

  if (!profile) {
    return jsonError(request, 502, {
      code: "update_failed",
      message: "Could not update test hours",
    });
  }
  return jsonOk(request, { ok: true, profile });
}

export async function POST(request: Request) {
  if (!assertIssueCareWriteRateLimit({ request, kind: "checkin", ipMaxPerMinute: 20 })) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many check-ins — try again shortly",
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const { email, tokenPayload, userEmail } = await resolveEmail(body);
  if (!email) {
    return jsonError(request, 401, {
      code: "auth_required",
      message: "Valid link or sign-in required",
    });
  }
  if (tokenPayload && userEmail && tokenPayload.email !== userEmail) {
    return jsonError(request, 403, {
      code: "token_mismatch",
      message: "Check-in link does not match signed-in email",
    });
  }
  if (!tokenPayload && !userEmail) {
    return jsonError(request, 401, {
      code: "auth_required",
      message: "Valid link or sign-in required",
    });
  }

  if (
    !assertIssueCareWriteRateLimit({
      request,
      kind: "checkin",
      email,
      emailOnly: true,
      emailMaxPerMinute: 10,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many check-ins for this email — try again shortly",
    });
  }

  if (action === "checkin") {
    const response = typeof body.response === "string" ? body.response : "";
    if (!isCheckinResponse(response)) {
      return jsonError(request, 400, {
        code: "invalid_response",
        message: "Invalid check-in response",
      });
    }
    const weekStart =
      (typeof body.weekStart === "string" && body.weekStart) ||
      tokenPayload?.day ||
      "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
      return jsonError(request, 400, {
        code: "week_required",
        message: "weekStart required",
      });
    }

    if (response === "pause") {
      const until = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await pauseTesterPrompts({ email, until });
    }

    const ok = await insertCheckin({
      email,
      betaRequestId: tokenPayload?.betaRequestId ?? null,
      weekStart,
      response,
      note: typeof body.note === "string" ? body.note : null,
    });
    if (!ok) {
      return jsonError(request, 502, {
        code: "checkin_failed",
        message: "Could not save check-in",
      });
    }
    return jsonOk(request, { ok: true });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message: 'action must be "checkin"',
  });
}
