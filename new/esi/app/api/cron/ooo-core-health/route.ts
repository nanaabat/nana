import { jsonError, jsonOk } from "@/lib/api/http-error";
import { verifyCronSecret } from "@/lib/issues/form-token";
import { runOooCoreHealthCron } from "@/lib/ooo/core-watchdog";

/**
 * Keep OOO Cores warm (Render) and page ESI team on down/recover.
 * Schedule: every minute (Vercel cron minimum).
 */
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

  const summary = await runOooCoreHealthCron();
  return jsonOk(request, { ok: true, summary });
}
