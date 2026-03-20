import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { readLatestInfoFromPublic } from "@/lib/desktop/release";

export async function GET(request: Request) {
  const latest = await readLatestInfoFromPublic();

  const origin = new URL(request.url).origin || env.NEXT_PUBLIC_APP_URL;

  return NextResponse.json({
    app: {
      platform: "windows",
      version: latest?.version ?? null,
      releaseDate: latest?.releaseDate ?? null,
    },
    updateFeedUrl: `${origin}/api/desktop/updates/windows/latest.yml`,
    downloadUrl: `${origin}/api/desktop/download/windows`,
  });
}

