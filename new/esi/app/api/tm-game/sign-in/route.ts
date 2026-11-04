import { findPlayerByEmail, issueSignIn, issueVerification } from "@/lib/time-machine-game/player-store";
import { deliverPlayerLink, json } from "@/lib/time-machine-game/deliver";
import { previewVerificationAllowed, requestHost } from "@/lib/time-machine-game/preview-mail";
import { normalizePlayerEmail } from "@/lib/time-machine-game/username";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { email?: string };
  try {
    body = (await request.json()) as { email?: string };
  } catch {
    return json({ error: "Enter your email." }, 400);
  }
  const email = normalizePlayerEmail(body.email ?? "");
  if (!email) return json({ error: "Enter a real email." }, 400);

  const player = await findPlayerByEmail(email);
  if (player === "unavailable") return json({ error: "Player store is not configured." }, 503);

  if (!player) {
    if (previewVerificationAllowed(requestHost(request))) {
      return json({ ok: false, error: "No player with that email." }, 404);
    }
    return json({ ok: true, delivery: "sent" });
  }

  const purpose = player.emailVerifiedAt ? "signin" : "verify";
  const token = player.emailVerifiedAt ? await issueSignIn(player.id) : await issueVerification(player.id);
  if (token === "unavailable") return json({ error: "Player store is not configured." }, 503);
  const delivery = await deliverPlayerLink(request, player, email, token, purpose);
  return json({ ok: true, ...delivery });
}
