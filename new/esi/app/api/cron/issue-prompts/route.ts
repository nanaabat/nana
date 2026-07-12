import { jsonError, jsonOk } from "@/lib/api/http-error";
import { verifyCronSecret } from "@/lib/issues/form-token";
import { runIssuePromptCron } from "@/lib/issues/run-prompts";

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

  const summary = await runIssuePromptCron();
  return jsonOk(request, { ok: true, summary });
}
