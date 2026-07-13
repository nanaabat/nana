import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import {
  fetchRhinoPluginZip,
  isUnsupportedRhinoVersion,
  openRhinoPluginRhpStream,
  parseRhinoVersionParam,
  readRhinoPluginRhp,
  rhinoPluginRhpName,
  rhinoPluginZipName,
  type SupportedRhinoVersion,
} from "@/lib/rhino/plugin-release";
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

/** Paid beta: download Echo for Rhino (.rhp or zip). */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    const access = await requireOooBetaAccess(request, user?.id ?? null, user?.email, {
      allowWithoutHostedCore: true,
    });
    if (!access.ok) return access.response;

    const { searchParams } = new URL(request.url);
    const versionParam = searchParams.get("version");
    const format = searchParams.get("format")?.trim().toLowerCase() ?? "rhp";

    if (isUnsupportedRhinoVersion(versionParam)) {
      return jsonError(request, 501, {
        code: "rhino6_unsupported",
        message: "Rhino 6 is not supported. Use Rhino 7 or 8.",
      });
    }

    const version = parseRhinoVersionParam(versionParam);
    if (!version) {
      return jsonError(request, 400, {
        code: "invalid_version",
        message: "version query required (7 or 8)",
      });
    }

    if (format === "rhp") {
      const stream = openRhinoPluginRhpStream(version);
      if (stream) {
        return new Response(nodeStreamToWeb(stream), {
          status: 200,
          headers: {
            ...DOWNLOAD_HEADERS,
            "Content-Type": "application/octet-stream",
            "Content-Disposition": `attachment; filename="${rhinoPluginRhpName(version)}"`,
          },
        });
      }

      const rhp = await readRhinoPluginRhp(version);
      if (!rhp) {
        return jsonError(request, 503, {
          code: "plugin_not_published",
          message: `Echo for Rhino ${version} is not on the server yet. Try again in a few minutes.`,
          details: { version },
        });
      }

      return new Response(new Uint8Array(rhp), {
        status: 200,
        headers: {
          ...DOWNLOAD_HEADERS,
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="${rhinoPluginRhpName(version)}"`,
        },
      });
    }

    const upstream = await fetchRhinoPluginZip(version);
    if (!upstream) {
      return jsonError(request, 503, {
        code: "plugin_not_published",
        message: `Echo for Rhino ${version} is not on the server yet. Try again in a few minutes.`,
        details: { version },
      });
    }

    const body = await upstream.arrayBuffer();
    return new Response(body, {
      status: 200,
      headers: {
        ...DOWNLOAD_HEADERS,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${rhinoPluginZipName(version)}"`,
      },
    });
  } catch (err) {
    console.error("[rhino/download]", err);
    return jsonError(request, 500, {
      code: "download_failed",
      message: "Echo plugin download failed. Try again in a minute.",
    });
  }
}

export type { SupportedRhinoVersion };
