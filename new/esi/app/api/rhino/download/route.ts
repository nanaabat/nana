import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/api/http-error";
import { requireOooBetaAccess } from "@/lib/billing/require-ooo-beta-access";
import {
  fetchRhinoPluginZip,
  isUnsupportedRhinoVersion,
  parseRhinoVersionParam,
  rhinoPluginZipName,
  type SupportedRhinoVersion,
} from "@/lib/rhino/plugin-release";

const DOWNLOAD_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

/** Paid beta: download OOO for Rhino plugin zip (Rhino 7 or 8). */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  const access = await requireOooBetaAccess(request, user?.id ?? null);
  if (!access.ok) return access.response;

  const { searchParams } = new URL(request.url);
  const versionParam = searchParams.get("version");

  if (isUnsupportedRhinoVersion(versionParam)) {
    return jsonError(request, 501, {
      code: "rhino6_unsupported",
      message: "Rhino 6 is not supported for OOO beta. Use Rhino 7 or 8.",
    });
  }

  const version = parseRhinoVersionParam(versionParam);
  if (!version) {
    return jsonError(request, 400, {
      code: "invalid_version",
      message: "version query required (7 or 8)",
    });
  }

  const upstream = await fetchRhinoPluginZip(version);
  if (!upstream) {
    return jsonError(request, 503, {
      code: "plugin_not_published",
      message: `OOO for Rhino ${version} package not published yet. Check back after the next release.`,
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
}

export type { SupportedRhinoVersion };
