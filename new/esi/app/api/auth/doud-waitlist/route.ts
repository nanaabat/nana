import { NextResponse } from "next/server";
import { gotrueEmailExists, gotrueGoogleEnabled } from "@/lib/doud-waitlist/account-lookup";
import { isDoudDeployment } from "@/lib/config/doud-domain-env";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";

export const dynamic = "force-dynamic";

/** Step 1 of the Doud waitlist form. Esi does not use this route. */
export async function POST(request: Request) {
  if (!isDoudDeployment()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  const email =
    body && typeof body === "object" && "email" in body
      ? String((body as { email?: unknown }).email ?? "")
          .trim()
          .toLowerCase()
      : "";
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });
  }
  if (
    !assertPublicIntakeRateLimit({
      request,
      email,
      kind: "doud-waitlist-step",
      ipMaxPerMinute: 12,
      emailMaxPerMinute: 6,
    })
  ) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const [exists, googleEnabled] = await Promise.all([gotrueEmailExists(email), gotrueGoogleEnabled()]);
  if (exists == null) {
    return NextResponse.json({ error: "Could not check that email. Try again." }, { status: 503 });
  }
  return NextResponse.json({ exists, googleEnabled });
}
