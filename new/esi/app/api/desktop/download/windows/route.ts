import fs from "node:fs";
import { NextResponse } from "next/server";
import {
  downloadContentTypeForAsset,
  fetchDesktopReleaseAsset,
  getDesktopReleaseAssetFsPath,
  getDesktopReleaseBaseUrl,
  installerFilenameFromPath,
  listGitHubReleaseAssetNames,
  readLatestInfoAny,
  readLatestInfoForArch,
  readLatestInfoFromPublic,
} from "@/lib/desktop/release";
import type { DesktopLatestInfo } from "@/lib/desktop/release";

function contentDispositionAttachment(filename: string): string {
  const safe = filename.replace(/"/g, "");
  return `attachment; filename="${safe}"`;
}

const DOWNLOAD_TRUST_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Download-Options": "noopen",
  "Cross-Origin-Resource-Policy": "same-site",
};

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const archParam = searchParams.get("arch");

  let latest: DesktopLatestInfo | null = null;
  if (archParam === "ia32" || archParam === "arm64") {
    latest = await readLatestInfoForArch(archParam);
  } else if (archParam === "x64") {
    latest = await readLatestInfoForArch("x64");
  } else if (archParam === null) {
    latest = await readLatestInfoFromPublic();
  } else {
    return NextResponse.json(
      { error: "Invalid arch (use x64, ia32, arm64, or omit for default x64)." },
      { status: 400 }
    );
  }

  if (!latest) {
    const any = await readLatestInfoAny();
    const base = process.env.ESI_DESKTOP_RELEASE_BASE_URL || getDesktopReleaseBaseUrl();
    if (!any) {
      return NextResponse.json(
        base
          ? {
              error:
                "Desktop release assets not published yet (missing remote latest.yml or per-arch channel files).",
              remoteLatestYmlUrl: `${base}/latest.yml`,
            }
          : {
              error:
                "Desktop release assets not published yet (add public/desktop-release/x64/latest.yml, ia32/latest.yml, or legacy latest.yml).",
            },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        error: `No installer metadata for arch=${archParam ?? "default"}. Publish that channel’s latest.yml (e.g. ia32/latest.yml).`,
        status: 404,
      },
      { status: 404 }
    );
  }

  const remoteBase = process.env.ESI_DESKTOP_RELEASE_BASE_URL;
  const installerPath = latest.installerPath.replace(/\\/g, "/").replace(/^\/+/, "");

  // Remote mode: proxy from uploaded release assets.
  if (remoteBase) {
    const res = await fetchDesktopReleaseAsset(remoteBase, installerPath);
    if (!res) {
      const remoteUrl = `${remoteBase.replace(/\/+$/, "")}/${installerPath}`;
      const githubPrivateHint =
        remoteUrl.includes("github.com/") && remoteUrl.includes("/releases/download/")
          ? " If this repository is private, set ESI_DESKTOP_RELEASE_AUTH_TOKEN (classic PAT: repo scope) in the web environment."
          : "";
      const debugAssets =
        process.env.ESI_DESKTOP_RELEASE_DEBUG_ASSETS === "1"
          ? ((await listGitHubReleaseAssetNames(remoteBase)) ?? [])
          : undefined;
      return NextResponse.json(
        {
          error: `Installer asset missing.${githubPrivateHint}`,
          installerPath: latest.installerPath,
          version: latest.version,
          status: 404,
          ...(debugAssets !== undefined ? { githubReleaseAssetNames: debugAssets } : {}),
        },
        { status: 404 }
      );
    }

    const filename = installerFilenameFromPath(installerPath);
    const mime = downloadContentTypeForAsset(installerPath);
    const contentLength = res.headers.get("content-length");
    return new NextResponse(res.body as any, {
      status: 200,
      headers: {
        "Content-Type": mime,
        ...(contentLength ? { "Content-Length": contentLength } : {}),
        "Content-Disposition": contentDispositionAttachment(filename),
        ...DOWNLOAD_TRUST_HEADERS,
      },
    });
  }

  // Local mode: serve from repo public directory.
  const fsPath = getDesktopReleaseAssetFsPath(latest.installerPath);
  if (!fs.existsSync(fsPath)) {
    return NextResponse.json(
      { error: "Installer asset missing", installerPath: latest.installerPath, version: latest.version },
      { status: 404 }
    );
  }

  const stat = fs.statSync(fsPath);
  if (stat.size <= 0) {
    return NextResponse.json(
      { error: "Installer asset is empty", installerPath: latest.installerPath, version: latest.version },
      { status: 500 }
    );
  }

  const mime = downloadContentTypeForAsset(latest.installerPath);
  const stream = fs.createReadStream(fsPath);

  const filename = installerFilenameFromPath(latest.installerPath);
  return new NextResponse(stream as any, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(stat.size),
      "Content-Disposition": contentDispositionAttachment(filename),
      ...DOWNLOAD_TRUST_HEADERS,
    },
  });
}

