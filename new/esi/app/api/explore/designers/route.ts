import { jsonError, jsonOk } from "@/lib/api/http-error";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { listExploreDesigners } from "@/lib/db/profiles";

export async function GET(request: Request) {
  if (
    !assertPublicIntakeRateLimit({
      request,
      kind: "explore-designers",
      ipMaxPerMinute: 60,
    })
  ) {
    return jsonError(request, 429, {
      code: "rate_limited",
      message: "Too many requests",
    });
  }

  try {
    const designers = await listExploreDesigners(48);
    return jsonOk(request, { designers });
  } catch {
    return jsonOk(request, { designers: [] });
  }
}
