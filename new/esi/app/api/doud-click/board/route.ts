import { clickJson, readDeviceToken } from "@/lib/doud-click/http";
import { clickBoard, playerFromDeviceToken } from "@/lib/doud-click/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const span = new URL(request.url).searchParams.get("span") === "week" ? "week" : "all";
  const player = await playerFromDeviceToken(await readDeviceToken());
  if (player === "unavailable") return clickJson({ error: "Scores are not ready yet." }, 503);
  const board = await clickBoard(span, player?.username ?? null);
  if (!board.ok) return clickJson({ error: "Scores are not ready yet." }, 503);
  return clickJson({ span, rows: board.board.rows, you: board.board.you });
}
