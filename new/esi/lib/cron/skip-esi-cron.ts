import { jsonOk } from "@/lib/api/http-error";
import { isDoudDeployment } from "@/lib/config/doud-domain-env";

/**
 * The six schedules in vercel.json are Esi jobs.
 * doud-main registers the same paths. On that project they return here
 * and do not read the Esi database, send Esi mail, or probe Esi Core.
 */
export function skipEsiCron(request: Request, job: string): Response | null {
  if (!isDoudDeployment()) return null;
  return jsonOk(request, {
    ok: true,
    skipped: true,
    job,
    reason: "Esi cron does not run on the Doud project.",
  });
}
