import { NextResponse } from "next/server";
import { previewVerificationAllowed, requestHost, requestOrigin } from "@/lib/time-machine-game/preview-mail";
import { sendPlayerLinkEmail } from "@/lib/time-machine-game/send-player-email";
import type { TmPlayer } from "@/lib/time-machine-game/player-store";

export async function deliverPlayerLink(
  request: Request,
  player: TmPlayer,
  email: string,
  token: string,
  purpose: "verify" | "signin",
) {
  const origin = requestOrigin(request);
  const path = `/api/tm-game/verify?token=${encodeURIComponent(token)}`;
  const url = origin ? `${origin}${path}` : path;
  const mail = await sendPlayerLinkEmail({ to: email, username: player.username, url, purpose });
  if (mail === "sent") return { delivery: "sent" as const };
  if (mail === "failed") return { delivery: "failed" as const };
  if (previewVerificationAllowed(requestHost(request))) {
    return { delivery: "preview" as const, previewPath: path };
  }
  return { delivery: "unavailable" as const };
}

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status });
}
