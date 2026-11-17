import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { authEntryPath } from "@/lib/auth/auth-entry-client";
import { jsonError } from "@/lib/api/http-error";
import { insertAnalyticsEventAdmin } from "@/lib/db/analytics";
import {
  DOUD_DOWNLOAD_CHECKOUT_PATH,
  DOUD_DOWNLOAD_PAGE_PATH,
  resolveDoudDownloadEntitlement,
} from "@/lib/doud/download-entitlement";
import { parseDoudDownloadPlatform } from "@/lib/doud/download-platforms";
import { resolveDoudInstallerUrl } from "@/lib/doud/release-assets";

export const dynamic = "force-dynamic";

const NO_STORE: Record<string, string> = {
  "Cache-Control": "private, no-store, max-age=0",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

function withNoStore<T extends Response>(res: T): T {
  for (const [k, v] of Object.entries(NO_STORE)) res.headers.set(k, v);
  return res;
}

async function track(userId: string, event: string, props: Record<string, unknown>) {
  try {
    await insertAnalyticsEventAdmin({ user_id: userId, event, props });
  } catch {
    // Analytics must never block a download.
  }
}

/**
 * GET /api/doud/download?platform=mac-arm64|mac-x64|windows-x64|linux-appimage|linux-deb
 * Signed out: 401. Not entitled: 402 (paywall). Entitled: 302 to a short-lived signed GitHub URL.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const platform = parseDoudDownloadPlatform(url.searchParams.get("platform"));
  if (!platform) {
    return withNoStore(
      jsonError(request, 400, {
        code: "invalid_platform",
        message: "Unknown platform. Use mac-arm64, mac-x64, windows-x64, linux-appimage, or linux-deb.",
      }),
    );
  }

  const user = await getCurrentUser();
  const entitlement = await resolveDoudDownloadEntitlement(user ? { id: user.id, email: user.email } : null);

  if (entitlement.status === "signed_out" || !user) {
    const res = jsonError(request, 401, {
      code: "unauthorized",
      message: "Sign in to download Doud.",
      details: { login: authEntryPath(DOUD_DOWNLOAD_PAGE_PATH, true) },
    });
    return withNoStore(res);
  }

  if (entitlement.status === "paywall") {
    await track(user.id, "doud.download.paywall", { platform });
    return withNoStore(
      jsonError(request, 402, {
        code: "payment_required",
        message: "Doud downloads are part of the paid beta.",
        details: { checkout: DOUD_DOWNLOAD_CHECKOUT_PATH, page: DOUD_DOWNLOAD_PAGE_PATH },
      }),
    );
  }

  const asset = await resolveDoudInstallerUrl(platform);
  if (!asset.ok) {
    await track(user.id, "doud.download.unavailable", { platform, code: asset.code });
    const status = asset.code === "not_configured" ? 503 : asset.code === "upstream_error" ? 502 : 404;
    return withNoStore(
      jsonError(request, status, {
        code: `download_${asset.code}`,
        message:
          asset.code === "asset_not_found" || asset.code === "release_not_found"
            ? "That installer is not available yet."
            : "Downloads are temporarily unavailable. Try again in a minute.",
      }),
    );
  }

  await track(user.id, "doud.download.started", {
    platform,
    reason: entitlement.reason,
    tag: asset.tag,
  });

  return withNoStore(NextResponse.redirect(asset.url, 302));
}
