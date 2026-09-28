import { NextResponse } from "next/server";
import { assertPublicIntakeRateLimit } from "@/lib/api/public-intake-rate-limit";
import { getCurrentUser } from "@/lib/auth/session";
import { doudCampusSurfaceOpen } from "@/lib/doud-campus/access";
import { parseDoudCampusIntake } from "@/lib/doud-campus/intake";
import {
  DOUD_CAMPUS_LINK_COOKIE,
  doudCampusLinkCookieOptions,
} from "@/lib/doud-campus/link-cookie";
import { DOUD_CAMPUS_PRIVACY, DOUD_CAMPUS_TERMS } from "@/lib/doud-campus/program";
import { linkDoudCampusGoogle, saveDoudCampusSignup } from "@/lib/db/doud-campus-signups";
import {
  clientIpFromRequest,
  clientUserAgentFromRequest,
  recordLegalAcceptance,
} from "@/lib/db/legal-acceptances";
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from "@/lib/legal/legal-docs";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!(await doudCampusSurfaceOpen())) {
    return NextResponse.json({ error: "Doud Campus is not open yet." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseDoudCampusIntake(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  if (
    !assertPublicIntakeRateLimit({
      request,
      email: parsed.value.email,
      kind: "doud-campus-join",
      ipMaxPerMinute: 8,
      emailMaxPerMinute: 4,
    })
  ) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  const saved = await saveDoudCampusSignup(parsed.value);
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error }, { status: saved.status });
  }

  const ip = clientIpFromRequest(request);
  const userAgent = clientUserAgentFromRequest(request);
  const docs = [
    { slug: TERMS_OF_SERVICE.slug, version: TERMS_OF_SERVICE.version },
    { slug: PRIVACY_POLICY.slug, version: PRIVACY_POLICY.version },
    { slug: DOUD_CAMPUS_TERMS.slug, version: DOUD_CAMPUS_TERMS.version },
    { slug: DOUD_CAMPUS_PRIVACY.slug, version: DOUD_CAMPUS_PRIVACY.version },
  ];
  await Promise.all(
    docs.map((doc) =>
      recordLegalAcceptance({
        email: parsed.value.email,
        docSlug: doc.slug,
        docVersion: doc.version,
        source: "signup",
        ip,
        userAgent,
        metadata: { program: "doud_campus", schoolId: parsed.value.schoolId },
      }),
    ),
  );

  const user = await getCurrentUser();
  const googleEmail = user?.email?.trim().toLowerCase() ?? "";
  if (user?.id && googleEmail) {
    const linked = await linkDoudCampusGoogle({
      signupId: saved.row.id,
      userId: user.id,
      googleEmail,
    });
    if (!linked) {
      return NextResponse.json(
        { error: "Could not link your Google account. Try again." },
        { status: 500 },
      );
    }
    const response = NextResponse.json({
      ok: true,
      email: parsed.value.email,
      continueWithGoogle: false,
    });
    response.cookies.set(DOUD_CAMPUS_LINK_COOKIE, "", doudCampusLinkCookieOptions(0));
    return response;
  }

  const response = NextResponse.json({
    ok: true,
    email: parsed.value.email,
    continueWithGoogle: true,
  });
  response.cookies.set(DOUD_CAMPUS_LINK_COOKIE, saved.row.id, doudCampusLinkCookieOptions());
  return response;
}
