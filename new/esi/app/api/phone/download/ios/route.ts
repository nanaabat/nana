import { NextResponse } from "next/server";
import { fetchIi1PhoneIpa, getIi1PhoneIpaMeta } from "@/lib/phone/release";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function downloadHeaders(filename: string): HeadersInit {
  const safe = filename.replace(/"/g, "");
  return {
    "Content-Type": "application/octet-stream",
    "Content-Disposition": `attachment; filename="${safe}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
}

/** GET /api/phone/download/ios: II.I Phone IPA (Sideloadly / AltStore). ?meta=1 returns JSON. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("meta") === "1") {
    const meta = await getIi1PhoneIpaMeta();
    const status = meta.available ? 200 : 503;
    return NextResponse.json(meta, { status });
  }

  const ipa = await fetchIi1PhoneIpa();
  if ("error" in ipa) {
    return NextResponse.json({ error: ipa.error }, { status: 503 });
  }
  if ("redirectUrl" in ipa) {
    return NextResponse.redirect(ipa.redirectUrl, 302);
  }

  return new NextResponse(Buffer.from(ipa.body), {
    status: 200,
    headers: downloadHeaders(ipa.filename),
  });
}
