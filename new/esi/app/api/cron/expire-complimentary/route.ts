import { jsonError, jsonOk } from "@/lib/api/http-error";
import { expireComplimentarySubscriptions } from "@/lib/billing/expire-complimentary";
import { skipEsiCron } from "@/lib/cron/skip-esi-cron";
import { verifyCronSecret } from "@/lib/issues/form-token";

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  const skipped = skipEsiCron(request, "expire-complimentary");
  if (skipped) return skipped;
  if (!verifyCronSecret(request)) {
    return jsonError(request, 401, {
      code: "unauthorized",
      message: "Invalid cron secret",
    });
  }

  const summary = await expireComplimentarySubscriptions();
  return jsonOk(request, { ok: true, summary });
}
