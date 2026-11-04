import { jsonError } from "@/lib/api/http-error";
import {
  buildYcReviewerInstallerZip,
  YC_DOUD_BUNDLE_FILENAME,
} from "@/lib/yc/reviewer-installers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Public YC reviewer installers.
 * One zip holds the Rhino 8 Windows plugin zip and the Illustrator CEP zip.
 * No session, no access token, no config.json.
 */
export async function GET(request: Request) {
  try {
    const zip = await buildYcReviewerInstallerZip();
    if (!zip) {
      return jsonError(request, 503, {
        code: "installers_unavailable",
        message: "Doud installers are not on the server yet. Try again in a few minutes.",
      });
    }

    return new Response(new Uint8Array(zip), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${YC_DOUD_BUNDLE_FILENAME}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex, nofollow",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (err) {
    console.error("[yc/doud/download]", err);
    return jsonError(request, 500, {
      code: "download_failed",
      message: "Doud installers could not be packed. Try again in a minute.",
    });
  }
}
