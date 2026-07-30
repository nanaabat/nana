import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { verifyIssueFormToken } from "@/lib/issues/form-token";
import { listHoursLogsForEmail, upsertHoursLog } from "@/lib/db/program-hours";
import { getTesterProfileByEmail } from "@/lib/db/beta-tester-profiles";

async function resolveReporter(request: Request, body?: Record<string, unknown>) {
  const url = new URL(request.url);
  const token =
    (typeof body?.token === "string" ? body.token : "") ||
    url.searchParams.get("t") ||
    "";
  const tokenPayload = token ? verifyIssueFormToken(token) : null;
  const user = await getCurrentUser();
  const userEmail = user?.email?.trim().toLowerCase() || "";
  const email = tokenPayload?.email || userEmail;
  return { email, tokenPayload, user, userEmail };
}

/** Tester portal: own issues + hours summary. */
export async function GET(request: Request) {
  const { email, userEmail, tokenPayload } = await resolveReporter(request);
  if (!email) {
    return jsonError(request, 401, {
      code: "auth_required",
      message: "Sign in or use a valid report link",
    });
  }
  if (tokenPayload && userEmail && tokenPayload.email !== userEmail) {
    return jsonError(request, 403, {
      code: "token_mismatch",
      message: "Link does not match signed-in email",
    });
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(request, 503, { code: "unavailable", message: "Service unavailable" });
  }

  const [{ data: issues }, hours, profile] = await Promise.all([
    admin
      .from("program_issues")
      .select(
        "id, title, status, product, severity, environment, created_at, updated_at, fix_summary, fix_version, nothing_to_report",
      )
      .eq("reporter_email", email)
      .order("created_at", { ascending: false })
      .limit(50),
    listHoursLogsForEmail(email, 14),
    getTesterProfileByEmail(email),
  ]);

  const issueIds = (issues ?? []).map((i) => String(i.id));
  let comments: {
    issue_id: string;
    body: string;
    created_at: string;
    visible_to_reporter: boolean;
  }[] = [];
  if (issueIds.length) {
    const { data: c } = await admin
      .from("program_issue_comments")
      .select("issue_id, body, created_at, visible_to_reporter")
      .in("issue_id", issueIds)
      .eq("visible_to_reporter", true)
      .order("created_at", { ascending: false })
      .limit(100);
    comments = (c ?? []).map((row) => ({
      issue_id: String(row.issue_id),
      body: String(row.body),
      created_at: String(row.created_at),
      visible_to_reporter: Boolean(row.visible_to_reporter),
    }));
  }

  return jsonOk(request, {
    ok: true,
    email,
    identityLinked: Boolean(profile?.user_id),
    testWindows: profile?.test_windows ?? [],
    issues: issues ?? [],
    comments,
    hours,
  });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = typeof body.action === "string" ? body.action : "";
  const { email, userEmail, tokenPayload, user } = await resolveReporter(request, body);
  if (!email) {
    return jsonError(request, 401, {
      code: "auth_required",
      message: "Sign in or use a valid report link",
    });
  }
  if (tokenPayload && userEmail && tokenPayload.email !== userEmail) {
    return jsonError(request, 403, {
      code: "token_mismatch",
      message: "Link does not match signed-in email",
    });
  }

  if (action === "log_hours") {
    // Hours logging requires signed-in session (same email).
    if (!userEmail || userEmail !== email) {
      return jsonError(request, 401, {
        code: "auth_required",
        message: "Sign in to log hours tested",
      });
    }
    const minutes = Number(body.minutesTested);
    if (!Number.isFinite(minutes) || minutes < 0) {
      return jsonError(request, 400, {
        code: "minutes_required",
        message: "minutesTested required",
      });
    }
    const profile = await getTesterProfileByEmail(email);
    const row = await upsertHoursLog({
      email,
      betaRequestId: profile?.beta_request_id ?? tokenPayload?.betaRequestId ?? null,
      minutesTested: minutes,
      windowsScheduled: profile?.test_windows?.length ?? 0,
      note: typeof body.note === "string" ? body.note : null,
    });
    if (!row) {
      return jsonError(request, 502, {
        code: "log_failed",
        message: "Could not save hours (is migration applied?)",
      });
    }
    return jsonOk(request, { ok: true, hours: row });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message: 'action must be "log_hours"',
  });
}
