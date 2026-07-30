import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import {
  fetchIllustratorPlugin,
  illustratorPluginFilename,
  openIllustratorPluginStream,
  parseIllustratorFormatParam,
} from "@/lib/illustrator/plugin-release";
import { Readable } from "node:stream";

export const runtime = "nodejs";

const DOWNLOAD_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

function nodeStreamToWeb(stream: Readable): ReadableStream<Uint8Array> {
  return Readable.toWeb(stream) as ReadableStream<Uint8Array>;
}

/** Paid beta: download Echo for Illustrator (.ccx for UPIA or .zip for sideload). */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email, {
      allowWithoutHostedCore: true,
    });
    if (!access.ok) return access.response;

    const { searchParams } = new URL(request.url);
    const format = parseIllustratorFormatParam(searchParams.get("format"));
    const filename = illustratorPluginFilename(format);
    const contentType = format === "ccx" ? "application/octet-stream" : "application/zip";

    const stream = openIllustratorPluginStream(format);
    if (stream) {
      return new Response(nodeStreamToWeb(stream), {
        status: 200,
        headers: {
          ...DOWNLOAD_HEADERS,
          "Content-Type": contentType,
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    const upstream = await fetchIllustratorPlugin(format);
    if (!upstream) {
      return jsonError(request, 503, {
        code: "plugin_not_published",
        message:
          "Echo for Illustrator is not on the server yet. Try again after CI publishes illustrator-beta.",
        details: { format },
      });
    }

    const body = await upstream.arrayBuffer();
    return new Response(body, {
      status: 200,
      headers: {
        ...DOWNLOAD_HEADERS,
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error("[illustrator/download]", err);
    return jsonError(request, 500, {
      code: "download_failed",
      message: "Echo for Illustrator download failed. Try again in a minute.",
    });
  }
}
