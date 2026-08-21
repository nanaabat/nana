import { NextResponse } from "next/server";
import { fetchIi1PhoneApk, getIi1PhoneApkMeta } from "@/lib/phone/release";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function downloadHeaders(filename: string): HeadersInit {
  const safe = filename.replace(/"/g, "");
  return {
    "Content-Type": "application/vnd.android.package-archive",
    "Content-Disposition": `attachment; filename="${safe}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
}

/** GET /api/phone/download/android: sideload APK. ?meta=1 returns JSON. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("meta") === "1") {
    const meta = await getIi1PhoneApkMeta();
    const status = meta.available ? 200 : 503;
    return NextResponse.json(meta, { status });
  }

  const apk = await fetchIi1PhoneApk();
  if ("error" in apk) {
    return NextResponse.json({ error: apk.error }, { status: 503 });
  }
  if ("redirectUrl" in apk) {
    return NextResponse.redirect(apk.redirectUrl, 302);
  }

  return new NextResponse(Buffer.from(apk.body), {
    status: 200,
    headers: downloadHeaders(apk.filename),
  });
}
