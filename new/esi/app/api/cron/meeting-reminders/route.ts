import { jsonError, jsonOk } from "@/lib/api/http-error";
import { verifyCronSecret } from "@/lib/issues/form-token";
import { runMeetingReminderCron } from "@/lib/scheduling/meeting-day-reminders";

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  if (!verifyCronSecret(request)) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Invalid cron secret",
    });
  }

  const summary = await runMeetingReminderCron();
  return jsonOk(request, { ok: true, summary });
}
