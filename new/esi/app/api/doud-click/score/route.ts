import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import { cleanClickToken, clickJson, readDeviceToken } from "@/lib/doud-click/http";
import { clickSummary, playerFromDeviceToken, submitClickGame } from "@/lib/doud-click/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  if (!assertPublicIntakeRateLimit({ request, kind: "doud-click-score", ipMaxPerMinute: 12 })) {
    return clickJson({ error: "Too many requests" }, 429);
  }
  let body: { token?: unknown; clicks?: unknown };
  try {
    body = (await request.json()) as { token?: unknown; clicks?: unknown };
  } catch {
    return clickJson({ error: "That score could not be saved." }, 400);
  }
  const token = cleanClickToken(body.token);
  if (!token) return clickJson({ error: "That game is over." }, 400);

  const player = await playerFromDeviceToken(await readDeviceToken());
  if (player === "unavailable") return clickJson({ error: "Scores are not ready yet." }, 503);
  const submitted = await submitClickGame({ token, clicks: body.clicks, player });
  if (!submitted.ok) {
    if (submitted.reason === "unavailable") return clickJson({ error: "Scores are not ready yet." }, 503);
    if (submitted.reason === "rate") return clickJson({ error: "Too many requests" }, 429);
    if (submitted.reason === "clock") return clickJson({ error: "That round was too short to save." }, 400);
    if (submitted.reason === "rejected") return clickJson({ error: "That score could not be saved." }, 400);
    return clickJson({ error: "That game is over." }, 400);
  }

  if (!submitted.saved || !player) {
    return clickJson({ saved: false, needsUsername: true, result: submitted.result });
  }
  const summary = await clickSummary(player.id);
  return clickJson({
    saved: true,
    needsUsername: false,
    result: submitted.result,
    username: player.username,
    best: summary.ok ? summary.best : submitted.result.youPoints,
    recent: summary.ok ? summary.recent : [],
  });
}
