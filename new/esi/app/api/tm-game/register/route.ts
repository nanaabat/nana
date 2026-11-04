import { createPlayer, findPlayerByEmail, issueVerification } from "@/lib/time-machine-game/player-store";
import { deliverPlayerLink, json } from "@/lib/time-machine-game/deliver";
import { normalizePlayerEmail, validateUsername } from "@/lib/time-machine-game/username";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { username?: string; email?: string };
  try {
    body = (await request.json()) as { username?: string; email?: string };
  } catch {
    return json({ error: "Send a username and email." }, 400);
  }
  const name = validateUsername(body.username ?? "");
  if (!name.ok) {
    const message =
      name.reason === "reserved" ? "That name is reserved." : "Use 3 to 20 letters, digits, or underscores.";
    return json({ error: message }, 400);
  }
  const email = normalizePlayerEmail(body.email ?? "");
  if (!email) return json({ error: "Enter a real email." }, 400);

  const created = await createPlayer({ username: name.username, email });
  if (!created.ok) {
    if (created.reason === "username") return json({ error: "That name is taken." }, 409);
    if (created.reason === "email") return json({ error: "That email is already playing. Sign in." }, 409);
    return json({ error: "Player store is not configured." }, 503);
  }

  const token = await issueVerification(created.player.id);
  if (token === "unavailable") return json({ error: "Player store is not configured." }, 503);
  const delivery = await deliverPlayerLink(request, created.player, email, token, "verify");
  return json({ ok: true, username: created.player.username, ...delivery });
}
