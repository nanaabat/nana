import fs from "node:fs";
import path from "node:path";

export const GOS_CLI_WIN_EXE_FILENAME = "gos.exe";
export const GOS_CLI_WIN_EXE_BUILD_NAME = "gos-win-x64.exe";

export function resolveGosCliWinExePath(): string | null {
  const candidates = [
    path.join(process.cwd(), "data", "gos-cli", GOS_CLI_WIN_EXE_BUILD_NAME),
    path.join(process.cwd(), "new", "esi", "data", "gos-cli", GOS_CLI_WIN_EXE_BUILD_NAME),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function remoteGosCliWinExeUrl(): string {
  return (process.env.ESI_GOS_CLI_WIN_EXE_URL || "").trim();
}
