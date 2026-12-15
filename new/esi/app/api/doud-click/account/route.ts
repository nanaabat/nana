import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { assertSameOrigin } from "@/lib/api/assert-same-origin";
import {
  cleanClickToken,
  clickJson,
  hashClickIp,
  readDeviceToken,
  withDeviceCookie,
} from "@/lib/doud-click/http";
import {
  claimClickGame,
  clickSummary,
  openClickAccount,
  playerFromDeviceToken,
  type ClickPlayer,
} from "@/lib/doud-click/store";
import { clickUsernameMessage, validateClickUsername } from "@/lib/doud-click/username";

export const dynamic = "force-dynamic";

async function signedInBody(player: ClickPlayer, extra: Record<string, unknown>) {
  const summary = await clickSummary(player.id);
  return clickJson({
    username: player.username,
    best: summary.ok ? summary.best : null,
    recent: summary.ok ? summary.recent : [],
    ...extra,
  });
}

export async function GET() {
  const player = await playerFromDeviceToken(await readDeviceToken());
  if (player === "unavailable") return clickJson({ error: "Scores are not ready yet." }, 503);
  if (!player) return clickJson({ username: null, best: null, recent: [] });
  return signedInBody(player, {});
}

export async function POST(request: Request) {
  const blocked = assertSameOrigin(request);
  if (blocked) return blocked;
  if (!assertPublicIntakeRateLimit({ request, kind: "doud-click-account", ipMaxPerMinute: 8 })) {
    return clickJson({ error: "Too many requests" }, 429);
  }
  let body: { username?: string; gameToken?: string };
  try {
    body = (await request.json()) as { username?: string; gameToken?: string };
  } catch {
    return clickJson({ error: "Use 3 to 16 letters, numbers, or underscore." }, 400);
  }
  const name = validateClickUsername(body.username ?? "");
  if (!name.ok) return clickJson({ error: clickUsernameMessage(name.reason) }, 400);

  const opened = await openClickAccount({
    username: name.username,
    deviceToken: await readDeviceToken(),
    ipHash: hashClickIp(request),
  });
  if (!opened.ok && opened.reason === "taken") return clickJson({ error: "That name is taken." }, 409);
  if (!opened.ok && opened.reason === "rate") return clickJson({ error: "Too many requests" }, 429);
  if (!opened.ok && opened.reason !== "device") return clickJson({ error: "Scores are not ready yet." }, 503);

  const player = opened.player;
  const fresh = opened.ok ? opened.deviceToken : null;
  const note =
    !opened.ok && opened.reason === "device" ? `This device already plays as ${player.username}.` : "";
  let saved = false;
  let result: unknown = null;
  let message = note;
  const gameToken = cleanClickToken(body.gameToken);
  if (gameToken) {
    const claimed = await claimClickGame(gameToken, player);
    if (!claimed.ok) {
      if (claimed.reason === "unavailable" || claimed.reason === "rate") {
        const response = clickJson(
          { error: claimed.reason === "rate" ? "Too many requests" : "Scores are not ready yet." },
          claimed.reason === "rate" ? 429 : 503,
        );
        if (fresh) return withDeviceCookie(response, fresh);
        return response;
      }
      message = message || "That score could not be saved.";
    } else {
      saved = true;
      result = claimed.result;
    }
  }

  const response = await signedInBody(player, { saved, result, message });
  if (fresh) return withDeviceCookie(response, fresh);
  return response;
}
