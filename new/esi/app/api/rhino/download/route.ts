import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/api/http-error";
import { requireOooBetaAccessForDownload } from "@/lib/billing/require-ooo-beta-download";
import { ECHO_SETUP_VERSION } from "@/lib/rhino/echo-setup-version";
import {
  fetchRhinoPluginZip,
  isUnsupportedRhinoVersion,
  parseRhinoPlatformParam,
  parseRhinoPluginChannel,
  parseRhinoVersionParam,
  readRhinoPluginRhp,
  rhinoPluginRhpName,
  rhinoPluginZipName,
  type SupportedRhinoVersion,
} from "@/lib/rhino/plugin-release";

export const runtime = "nodejs";

const DOWNLOAD_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Echo-Setup-Version": ECHO_SETUP_VERSION,
};

/** Paid beta: download Echo for Rhino (.rhp or zip). */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    // Lease-first gate (Apple-style): valid device lease soft-allows the zip when
    // live subscription lookup blips. Setup downloads stay on the strict path.
    const access = await requireOooBetaAccessForDownload(
      request,
      user?.id ?? null,
      user?.email,
      { leaseGrace: true },
    );
    if (!access.ok) return access.response;

    const { searchParams } = new URL(request.url);
    const versionParam = searchParams.get("version");
    const format = searchParams.get("format")?.trim().toLowerCase() ?? "rhp";
    const platform = parseRhinoPlatformParam(searchParams.get("platform"));

    if (isUnsupportedRhinoVersion(versionParam)) {
      return jsonError(request, 501, {
        code: "rhino6_unsupported",
        message: "Rhino 6 is not supported. Use Rhino 7 or 8.",
      });
    }

    const version = parseRhinoVersionParam(versionParam);
    const channel = parseRhinoPluginChannel(searchParams.get("channel"));
    if (!version) {
      return jsonError(request, 400, {
        code: "invalid_version",
        message: "version query required (7 or 8)",
      });
    }

    if (platform === "mac" && version === "7") {
      return jsonError(request, 400, {
        code: "rhino7_mac_unsupported",
        message: "Echo on macOS supports Rhino 8 only. Use platform=mac with version=8.",
      });
    }

    if (format === "rhp") {
      // Always resolve via readRhinoPluginRhp (GitHub release first, bundle fallback).
      // Streaming the on-disk bundle skipped newer GitHub builds after version bumps.
      const rhp = await readRhinoPluginRhp(version, platform);
      if (!rhp) {
        return jsonError(request, 503, {
          code: "plugin_not_published",
          message:
            platform === "mac"
              ? `Echo for Rhino ${version} on macOS is not on the server yet. Try again in a few minutes.`
              : `Echo for Rhino ${version} is not on the server yet. Try again in a few minutes.`,
          details: { version, platform },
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

    const upstream = await fetchRhinoPluginZip(version, platform, channel);
    if (!upstream) {
      return jsonError(request, 503, {
        code: "plugin_not_published",
        message:
          platform === "mac"
            ? `Echo for Rhino ${version} on macOS is not on the server yet. Try again in a few minutes.`
            : `Echo for Rhino ${version} is not on the server yet. Try again in a few minutes.`,
        details: { version, platform },
      });
    }

    const body = await upstream.arrayBuffer();
    return new Response(body, {
      status: 200,
      headers: {
        ...DOWNLOAD_HEADERS,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${rhinoPluginZipName(version, platform)}"`,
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
