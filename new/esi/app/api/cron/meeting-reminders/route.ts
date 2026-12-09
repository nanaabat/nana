import { jsonError, jsonOk } from "@/lib/api/http-error";
import { skipEsiCron } from "@/lib/cron/skip-esi-cron";
import { verifyCronSecret } from "@/lib/issues/form-token";
import { runMeetingReminderCron } from "@/lib/scheduling/meeting-day-reminders";

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  const skipped = skipEsiCron(request, "meeting-reminders");
  if (skipped) return skipped;
  if (!verifyCronSecret(request)) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Invalid cron secret",
    });
  }

  const summary = await runMeetingReminderCron();
  return jsonOk(request, { ok: true, summary });
}
