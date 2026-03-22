import { NextResponse } from "next/server";
import { env } from "@/config/env";
import {
  installerArchLabel,
  installerArchShortHint,
  installerFilenameFromPath,
  readLatestInfoForArch,
  readLatestInfoFromPublic,
} from "@/lib/desktop/release";

export async function GET(request: Request) {
  const latest = await readLatestInfoFromPublic();
  const ia32Latest = await readLatestInfoForArch("ia32");

  const origin = new URL(request.url).origin || env.NEXT_PUBLIC_APP_URL;

  const installerFilename = latest ? installerFilenameFromPath(latest.installerPath) : null;
  const installerArch = latest?.installerArch ?? null;

  /** Optional: publish a separate 32-bit build elsewhere and expose it for manual download. */
  const ia32DownloadUrl = process.env.ESI_DESKTOP_WINDOWS_IA32_DOWNLOAD_URL?.trim() || null;

  const internalIa32Download =
    ia32Latest && installerArch !== "ia32"
      ? `${origin}/api/desktop/download/windows?arch=ia32`
      : null;

  return NextResponse.json({
    app: {
      platform: "windows",
      version: latest?.version ?? null,
      releaseDate: latest?.releaseDate ?? null,
    },
    /** Canonical x64 feed (electron-updater on 64-bit Windows). */
    updateFeedUrl: `${origin}/api/desktop/updates/windows/x64/latest.yml`,
    updateFeedUrls: {
      x64: `${origin}/api/desktop/updates/windows/x64/latest.yml`,
      ia32: `${origin}/api/desktop/updates/windows/ia32/latest.yml`,
      arm64: `${origin}/api/desktop/updates/windows/arm64/latest.yml`,
    },
    /** Legacy single-file feed (older desktop builds); still works if you only publish root `latest.yml`. */
    updateFeedUrlLegacy: `${origin}/api/desktop/updates/windows/latest.yml`,
    downloadUrl: `${origin}/api/desktop/download/windows`,
    installerFilename,
    installerArch,
    installerArchLabel: installerArchLabel(installerArch),
    installerArchHint: installerArchShortHint(installerArch),
    installerFilenameIa32: ia32Latest ? installerFilenameFromPath(ia32Latest.installerPath) : null,
    sha512Ia32: ia32Latest?.sha512 ?? null,
    /**
     * ia32 when published to this site (`ia32/latest.yml`), or override via `ESI_DESKTOP_WINDOWS_IA32_DOWNLOAD_URL`.
     */
    alternateWindowsInstaller:
      (internalIa32Download || (ia32DownloadUrl && installerArch !== "ia32"))
        ? {
            arch: "ia32" as const,
            label: "32-bit (x86 / ia32) — legacy Windows only",
            downloadUrl: internalIa32Download ?? ia32DownloadUrl!,
          }
        : null,
    sha512: latest?.sha512 ?? null,
    /**
     * Short note for UI: code signing is the main way to reduce browser / OS warnings.
     */
    trustHint:
      "Browsers may warn on unsigned or newly published installers. Authenticode signing improves trust over time.",
  });
}

