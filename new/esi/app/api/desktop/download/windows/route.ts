import fs from "node:fs";
import { NextResponse } from "next/server";
import { getDesktopReleaseAssetFsPath, getDesktopReleaseBaseUrl, mimeTypeForAsset, readLatestInfoFromPublic } from "@/lib/desktop/release";

export async function GET(request: Request) {
  const latest = await readLatestInfoFromPublic();
  if (!latest) {
    const base = process.env.ESI_DESKTOP_RELEASE_BASE_URL || getDesktopReleaseBaseUrl();
    return NextResponse.json(
      base
        ? { error: "Desktop release assets not published yet (missing remote latest.yml).", remoteLatestYmlUrl: `${base}/latest.yml` }
        : { error: "Desktop release assets not published yet (missing public/desktop-release/latest.yml)." },
      { status: 503 }
    );
  }

  const remoteBase = process.env.ESI_DESKTOP_RELEASE_BASE_URL;
  const installerPath = latest.installerPath.replace(/\\/g, "/").replace(/^\/+/, "");

  // Remote mode: proxy from uploaded release assets.
  if (remoteBase) {
    const remoteUrl = `${remoteBase.replace(/\/+$/, "")}/${installerPath}`;
    const res = await fetch(remoteUrl, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json(
        {
          error: "Installer asset missing",
          installerPath: latest.installerPath,
          version: latest.version,
          status: res.status,
        },
        { status: 404 }
      );
    }

    const mime = mimeTypeForAsset(installerPath);
    const contentLength = res.headers.get("content-length");
    return new NextResponse(res.body as any, {
      status: 200,
      headers: {
        "Content-Type": mime,
        ...(contentLength ? { "Content-Length": contentLength } : {}),
        "Content-Disposition": `attachment; filename="${installerPath.replace(/^.*[\\/]/, "")}"`,
        "Cache-Control": "no-store",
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

  const mime = mimeTypeForAsset(latest.installerPath);
  const stream = fs.createReadStream(fsPath);

  const filename = latest.installerPath.replace(/^.*[\\/]/, "");
  return new NextResponse(stream as any, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(stat.size),
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

