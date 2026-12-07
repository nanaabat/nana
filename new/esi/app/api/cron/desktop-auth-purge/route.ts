import { NextResponse } from "next/server";
import { skipEsiCron } from "@/lib/cron/skip-esi-cron";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { purgeExpiredDesktopAuthRequests } from "@/lib/desktop/purge-expired-desktop-auth";
import { verifyCronSecret } from "@/lib/issues/form-token";

async function run(request: Request) {
  const skipped = skipEsiCron(request, "desktop-auth-purge");
  if (skipped) return skipped;
  if (!verifyCronSecret(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return NextResponse.json({ error: "Desktop auth is not configured" }, { status: 503 });
  }

  try {
    const result = await purgeExpiredDesktopAuthRequests(admin);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    console.error("[cron/desktop-auth-purge]", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Purge failed" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
