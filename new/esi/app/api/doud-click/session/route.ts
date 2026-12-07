import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { clickJson, hashClickIp } from "@/lib/doud-click/http";
import { openClickGame } from "@/lib/doud-click/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  if (!assertPublicIntakeRateLimit({ request, kind: "doud-click-session", ipMaxPerMinute: 10 })) {
    return clickJson({ error: "Too many requests" }, 429);
  }
  const opened = await openClickGame(hashClickIp(request));
  if (!opened.ok) {
    if (opened.reason === "rate") return clickJson({ error: "Too many requests" }, 429);
    return clickJson({ error: "Scores are not ready yet." }, 503);
  }
  return clickJson({ token: opened.token, seed: opened.seed });
}
