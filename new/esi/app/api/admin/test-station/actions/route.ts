import { jsonError, jsonOk } from "@/lib/api/http-error";
import { requireAdminCapability } from "@/lib/auth/require-capability";
import { etParts } from "@/lib/issues/et-time";
import {
  listTestStationMarks,
} from "@/lib/beta/test-station";
import {
  adminMarkTestStationDone,
  resolveTesterForEmail,
  sendPretestForTesterDay,
} from "@/lib/beta/test-station-ops";

export async function POST(request: Request) {
  const gate = await requireAdminCapability(request, "admin_console");
  if (!gate.ok) return gate.response;

  let body: {
    action?: string;
    email?: string;
    etDate?: string;
    hour?: number | null;
    dryRun?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON" });
  }

  const action = body.action?.trim() || "";
  const email = body.email?.trim().toLowerCase() || "";
  const etDate = body.etDate?.trim().slice(0, 10) || "";
  if (!email || !etDate) {
    return jsonError(request, 400, {
      code: "missing_fields",
      message: "email and etDate required",
    });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(etDate)) {
    return jsonError(request, 400, {
      code: "invalid_et_date",
      message: "etDate must be YYYY-MM-DD",
    });
  }

  const tester = await resolveTesterForEmail(email);
  if (!tester) {
    return jsonError(request, 404, {
      code: "tester_not_on_station",
      message: "Accepted tester with test_windows required",
    });
  }

  const weekday = (() => {
    // Derive weekday from ET civil date via noon UTC probe
    const probe = new Date(`${etDate}T16:00:00.000Z`);
    return etParts(probe).weekday;
  })();
  const dayWindows = tester.testWindows.filter((w) => w.weekday === weekday);
  const hour =
    body.hour == null || Number.isNaN(Number(body.hour))
      ? null
      : Number(body.hour);

  if (action === "send_pretest") {
    const windows =
      hour != null ? dayWindows.filter((w) => w.hour === hour) : dayWindows;
    if (!windows.length) {
      return jsonError(request, 400, {
        code: "no_windows_that_day",
        message: "No test windows for that ET weekday",
      });
    }
    const marks = await listTestStationMarks({ fromDate: etDate, toDate: etDate });
    const alreadySent = marks.some(
      (m) =>
        m.email === email &&
        m.et_date === etDate &&
        m.pre_test_sent_at &&
        (hour == null || m.hour === hour),
    );
    const result = await sendPretestForTesterDay({
      email,
      etDate,
      windows,
      name: tester.name,
      betaRequestId: tester.betaRequestId,
      alreadySent,
      skipIfAlreadySent: true,
      adminAction: true,
      dryRun: Boolean(body.dryRun),
      markOnDryRun: Boolean(body.dryRun),
    });
    if (!result.ok) {
      return jsonError(request, 502, {
        code: "send_failed",
        message: result.reason,
      });
    }
    return jsonOk(request, {
      ok: true,
      action,
      skipped: Boolean(result.skipped),
      dryRun: Boolean(body.dryRun),
    });
  }

  if (action === "mark_done") {
    const windows =
      hour != null
        ? dayWindows.filter((w) => w.hour === hour)
        : dayWindows.length
          ? dayWindows
          : hour != null
            ? [{ weekday, hour }]
            : [];
    const result = await adminMarkTestStationDone({
      email,
      etDate,
      hour,
      betaRequestId: tester.betaRequestId,
      windows: windows.length ? windows : undefined,
    });
    return jsonOk(request, { ok: true, action, marked: result.marked });
  }

  return jsonError(request, 400, {
    code: "invalid_action",
    message: "action must be send_pretest or mark_done",
  });
}
