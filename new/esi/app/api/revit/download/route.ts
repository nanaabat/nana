import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import {
  fetchRevitPluginZip,
  openRevitPluginZipStream,
  parseRevitVersionParam,
  revitPluginZipName,
  SUPPORTED_REVIT_VERSIONS,
  type SupportedRevitVersion,
} from "@/lib/revit/plugin-release";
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

/** Paid beta: download Echo for Revit (.zip with .dll + .addin). */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email, {
      allowWithoutHostedCore: true,
    });
    if (!access.ok) return access.response;

    const { searchParams } = new URL(request.url);
    const versionParam = searchParams.get("version");
    const format = searchParams.get("format")?.trim().toLowerCase() ?? "zip";

    const version = parseRevitVersionParam(versionParam);
    if (!version) {
      return jsonError(request, 400, {
        code: "invalid_version",
        message: `version query required (${SUPPORTED_REVIT_VERSIONS.join(" | ")})`,
      });
    }

    if (format !== "zip") {
      return jsonError(request, 400, {
        code: "invalid_format",
        message: "Only format=zip is supported for Revit",
      });
    }

    const stream = openRevitPluginZipStream(version);
    if (stream) {
      return new Response(nodeStreamToWeb(stream), {
        status: 200,
        headers: {
          ...DOWNLOAD_HEADERS,
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${revitPluginZipName(version)}"`,
        },
      });
    }

    const upstream = await fetchRevitPluginZip(version);
    if (!upstream) {
      return jsonError(request, 503, {
        code: "plugin_not_published",
        message: `Echo for Revit ${version} is not on the server yet. Try again after CI publishes revit-beta.`,
        details: { version },
      });
    }

    const body = await upstream.arrayBuffer();
    return new Response(body, {
      status: 200,
      headers: {
        ...DOWNLOAD_HEADERS,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${revitPluginZipName(version)}"`,
      },
    });
  } catch (err) {
    console.error("[revit/download]", err);
    return jsonError(request, 500, {
      code: "download_failed",
      message: "Echo for Revit download failed. Try again in a minute.",
    });
  }
}

export type { SupportedRevitVersion };
