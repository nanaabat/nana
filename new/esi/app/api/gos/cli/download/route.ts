import { NextResponse } from "next/server";
import {
  GOS_CLI_ZIP_FILENAME,
  buildGosCliZip,
} from "@/lib/gos/cli-bundle";

export const runtime = "nodejs";

/**
 * GET /api/gos/cli/download
 * GOS CLI zip package (Node 18+). Prefer /api/gos/cli/setup for one-click install.
 * Seal still requires a paid GOS session.
 */
export async function GET() {
  try {
    const { zip, version } = buildGosCliZip();
    return new NextResponse(new Uint8Array(zip), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${GOS_CLI_ZIP_FILENAME}"`,
        "Content-Length": String(zip.length),
        "Cache-Control": "public, max-age=300",
        "X-Gos-Cli-Version": version,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "gos_cli_download_failed";
    console.error("[gos/cli/download]", msg);
    return NextResponse.json(
      {
        error: "gos_cli_unavailable",
        message: "GOS CLI package is not available on this host yet",
      },
      { status: 503 }
    );
  }
}
