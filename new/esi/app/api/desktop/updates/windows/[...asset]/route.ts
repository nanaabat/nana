import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  fetchDesktopReleaseAsset,
  getDesktopReleaseAssetFsPath,
  getDesktopReleaseBaseUrl,
  mimeTypeForAsset,
  readLatestInfoAny,
  resolveUpdateAssetCandidates,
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
  const latestAny = await readLatestInfoAny();
  if (!latestAny) {
    const base = remoteBase || getDesktopReleaseBaseUrl();
    const authHint = process.env.ESI_DESKTOP_RELEASE_AUTH_TOKEN
      ? " Confirm the GitHub release tag has latest.yml / latest-x64.yml and the token can read private release assets."
      : " For private GitHub releases set ESI_DESKTOP_RELEASE_AUTH_TOKEN (repo-scoped PAT).";
    return NextResponse.json(
      base
        ? {
            error:
              "Desktop release assets not reachable yet (missing remote latest.yml or x64|ia32 channel files)." +
              authHint,
            remoteLatestYmlUrl: `${base}/latest.yml`,
            remoteBaseUrl: base,
          }
        : {
            error:
              "Desktop release assets not published yet. Set ESI_DESKTOP_RELEASE_BASE_URL (or NEXT_PUBLIC_ESI_SITE_TIER) and ESI_DESKTOP_RELEASE_AUTH_TOKEN for private GitHub releases, or add public/desktop-release/x64/latest.yml.",
          },
      { status: 503 }
    );
  }

  const assetRelativePath = sanitizeAssetRelativePath(getAssetRelativePath(asset));
  if (!assetRelativePath) {
    return NextResponse.json({ error: "Invalid asset path" }, { status: 400 });
  }

  const candidates = resolveUpdateAssetCandidates(assetRelativePath);
  const cacheControlFor = (p: string) =>
    p.toLowerCase().endsWith("latest.yml")
      ? "public, max-age=0, s-maxage=60"
      : "public, max-age=86400, s-maxage=86400";

  // Remote mode: proxy from uploaded release assets (try aliased paths, e.g. latest-x64.yml).
  if (remoteBase) {
    let res: Response | null = null;
    let servedPath = "";
    for (const candidate of candidates) {
      const attempt = await fetchDesktopReleaseAsset(remoteBase, candidate);
      if (attempt) {
        res = attempt;
        servedPath = candidate;
        break;
      }
    }
    if (!res) {
      const remoteUrl = `${remoteBase.replace(/\/+$/, "")}/${candidates[0] ?? assetRelativePath}`;
      const githubPrivateHint =
        remoteUrl.includes("github.com/") && remoteUrl.includes("/releases/download/")
          ? " If this repository is private, set ESI_DESKTOP_RELEASE_AUTH_TOKEN in the web environment."
          : "";
      return NextResponse.json(
        {
          error: `Asset not found.${githubPrivateHint}`,
          asset: assetRelativePath,
          tried: candidates,
          latestVersion: latestAny.version,
          updateFeedUrls: {
            x64: `${origin}/api/desktop/updates/windows/x64/latest.yml`,
            ia32: `${origin}/api/desktop/updates/windows/ia32/latest.yml`,
          },
          status: 404,
        },
        { status: 404 }
      );
    }

    const mime = mimeTypeForAsset(servedPath);
    const contentLength = res.headers.get("content-length");
    return new NextResponse(res.body as any, {
      status: 200,
      headers: {
        "Content-Type": mime,
        ...(contentLength ? { "Content-Length": contentLength } : {}),
        "Cache-Control": cacheControlFor(servedPath),
      },
    });
  }

  // Local mode: serve from repo public directory.
  let fsPath: string | null = null;
  let servedLocal = "";
  for (const candidate of candidates) {
    const p = getDesktopReleaseAssetFsPath(candidate);
    if (fs.existsSync(p)) {
      fsPath = p;
      servedLocal = candidate;
      break;
    }
  }

  if (!fsPath) {
    return NextResponse.json(
      {
        error: "Asset not found",
        asset: assetRelativePath,
        tried: candidates,
        latestVersion: latestAny.version,
        updateFeedUrls: {
          x64: `${origin}/api/desktop/updates/windows/x64/latest.yml`,
          ia32: `${origin}/api/desktop/updates/windows/ia32/latest.yml`,
        },
      },
      { status: 404 }
    );
  }

  const stat = fs.statSync(fsPath);
  const mime = mimeTypeForAsset(servedLocal);

  const stream = fs.createReadStream(fsPath);

  return new NextResponse(stream as any, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(stat.size),
      "Cache-Control": cacheControlFor(servedLocal),
    },
  });
}

