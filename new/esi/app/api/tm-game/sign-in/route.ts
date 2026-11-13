import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { signInTimeTravel, withPlayAuthCookies } from "@/lib/time-machine-game/esi-account";
import { json } from "@/lib/time-machine-game/deliver";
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

  const signed = await signInTimeTravel(email);
  if (!signed.ok) return json({ error: signed.error }, signed.status);
  return withPlayAuthCookies(json({ ok: true, delivery: "sent" }), signed);
}
