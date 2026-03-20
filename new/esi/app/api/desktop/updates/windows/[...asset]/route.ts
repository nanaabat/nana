import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  buildDesktopReleaseFetchHeaders,
  getDesktopReleaseAssetFsPath,
  getDesktopReleaseBaseUrl,
  mimeTypeForAsset,
  readLatestInfoFromPublic,
} from "@/lib/desktop/release";

export const dynamic = "force-dynamic";

function getAssetRelativePath(asset: string[]): string {
  // asset comes after `/windows/`; e.g. `["latest.yml"]` or `["Esi Setup 0.2.5.exe"]`
  return asset.join("/");
}

function sanitizeAssetRelativePath(assetRelativePath: string): string | null {
  const normalized = assetRelativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized) return null;
  if (normalized.split("/").some((seg) => seg === ".." || seg.includes(".."))) return null;
  return normalized;
}

export async function GET(request: Request, { params }: { params: Promise<{ asset: string[] }> }) {
  const { asset } = await params;
  const origin = new URL(request.url).origin;
  const remoteBase = process.env.ESI_DESKTOP_RELEASE_BASE_URL;

  // Ensure we have *some* release info so we can fail with a helpful error if the
  // release folder hasn't been populated yet.
  const latest = await readLatestInfoFromPublic();
  if (!latest) {
    const base = remoteBase || getDesktopReleaseBaseUrl();
    return NextResponse.json(
      base
        ? { error: "Desktop release assets not published yet (missing remote latest.yml)." , remoteLatestYmlUrl: `${base}/latest.yml` }
        : { error: "Desktop release assets not published yet (missing public/desktop-release/latest.yml)." },
      { status: 503 }
    );
  }

  const assetRelativePath = sanitizeAssetRelativePath(getAssetRelativePath(asset));
  if (!assetRelativePath) {
    return NextResponse.json({ error: "Invalid asset path" }, { status: 400 });
  }

  // Remote mode: proxy from uploaded release assets.
  if (remoteBase) {
    const remoteUrl = `${remoteBase.replace(/\/+$/, "")}/${assetRelativePath}`;
    const headers = buildDesktopReleaseFetchHeaders();
    const res = await fetch(remoteUrl, { cache: "no-store", ...(headers ? { headers } : {}) });
    if (!res.ok) {
      const githubPrivateHint =
        remoteUrl.includes("github.com/") && remoteUrl.includes("/releases/download/")
          ? " If this repository is private, set ESI_DESKTOP_RELEASE_AUTH_TOKEN in the web environment."
          : "";
      return NextResponse.json(
        {
          error: `Asset not found.${githubPrivateHint}`,
          asset: assetRelativePath,
          latestVersion: latest.version,
          updateFeedUrl: `${origin}/api/desktop/updates/windows/latest.yml`,
          status: res.status,
        },
        { status: 404 }
      );
    }

    const mime = mimeTypeForAsset(assetRelativePath);
    const contentLength = res.headers.get("content-length");
    return new NextResponse(res.body as any, {
      status: 200,
      headers: {
        "Content-Type": mime,
        ...(contentLength ? { "Content-Length": contentLength } : {}),
        "Cache-Control": assetRelativePath.toLowerCase().endsWith("latest.yml")
          ? "public, max-age=0, s-maxage=60"
          : "public, max-age=86400, s-maxage=86400",
      },
    });
  }

  // Local mode: serve from repo public directory.
  const fsPath = getDesktopReleaseAssetFsPath(assetRelativePath);

  if (!fs.existsSync(fsPath)) {
    return NextResponse.json(
      { error: "Asset not found", asset: assetRelativePath, latestVersion: latest.version, updateFeedUrl: `${origin}/api/desktop/updates/windows/latest.yml` },
      { status: 404 }
    );
  }

  const stat = fs.statSync(fsPath);
  const mime = mimeTypeForAsset(assetRelativePath);

  const stream = fs.createReadStream(fsPath);

  return new NextResponse(stream as any, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(stat.size),
      // YAML should not be cached for long; binaries can be immutable in a real release.
      "Cache-Control": assetRelativePath.toLowerCase().endsWith("latest.yml")
        ? "public, max-age=0, s-maxage=60"
        : "public, max-age=86400, s-maxage=86400",
    },
  });
}

