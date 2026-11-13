import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { joinTimeTravel, withPlayAuthCookies } from "@/lib/time-machine-game/esi-account";
import { json } from "@/lib/time-machine-game/deliver";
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
  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "auth-email-otp",
      ipMaxPerMinute: 12,
      emailMaxPerMinute: 6,
    })
  ) {
    return json({ error: "Too many requests" }, 429);
  }

  const joined = await joinTimeTravel({ email, username: name.username });
  if (!joined.ok) return json({ error: joined.error }, joined.status);
  return withPlayAuthCookies(json({ ok: true, delivery: "sent", username: name.username }), joined);
}
