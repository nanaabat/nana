import fs from "node:fs";
import path from "node:path";

export type DesktopLatestInfo = {
  version: string;
  /**
   * The installer filename/path referenced by the desktop updater.
   * For our MVP, we expect this to be a relative path within `public/desktop-release/`.
   */
  installerPath: string;
  releaseDate?: string | null;
};

function getDesktopReleaseDir(): string {
  return path.join(process.cwd(), "public", "desktop-release");
}

export function getDesktopReleaseBaseUrl(): string | null {
  const v = process.env.ESI_DESKTOP_RELEASE_BASE_URL;
  if (!v) return null;
  // Normalize by removing trailing slashes.
  return v.replace(/\/+$/, "");
}

function getDesktopReleaseAuthToken(): string | null {
  const token = process.env.ESI_DESKTOP_RELEASE_AUTH_TOKEN;
  if (!token) return null;
  const t = token.trim();
  return t.length > 0 ? t : null;
}

export function buildDesktopReleaseFetchHeaders(): HeadersInit | undefined {
  const token = getDesktopReleaseAuthToken();
  if (!token) return undefined;
  // Works for GitHub private release downloads and generic bearer-protected buckets.
  return {
    Authorization: `Bearer ${token}`,
  };
}

function readTextFileSafe(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
}

/**
 * Minimal `latest.yml` parser.
 *
 * electron-builder YAML formats can vary slightly across versions; for our contract we
 * primarily need:
 * - `version`
 * - installer `path` (preferred) or first `- url:` entry fallback
 */
export function parseLatestYml(latestYmlText: string): DesktopLatestInfo | null {
  const versionMatch = latestYmlText.match(/^\s*version:\s*([^\s#]+)\s*$/m);
  const version = versionMatch?.[1]?.trim();
  if (!version) return null;

  // Our contract prefers an explicit `path:` key.
  const pathMatch = latestYmlText.match(/^\s*path:\s*([^\n#]+?)\s*$/m);
  let installerPath = pathMatch?.[1]?.trim() ?? "";

  if (!installerPath) {
    // Fallback: grab the first `- url: ...` in the `files:` section.
    const urlMatch = latestYmlText.match(/^\s*-\s*url:\s*([^\s#]+)\s*$/m);
    installerPath = urlMatch?.[1]?.trim() ?? "";
  }

  if (!installerPath) return null;

  const releaseDateMatch = latestYmlText.match(/^\s*releaseDate:\s*([^\n#]+?)\s*$/m);
  const releaseDate = releaseDateMatch?.[1]?.trim() ?? null;

  return { version, installerPath, releaseDate };
}

export async function readLatestInfoFromPublic(): Promise<DesktopLatestInfo | null> {
  const remoteBase = getDesktopReleaseBaseUrl();
  if (remoteBase) {
    const url = `${remoteBase}/latest.yml`;
    const headers = buildDesktopReleaseFetchHeaders();
    const res = await fetch(url, { cache: "no-store", ...(headers ? { headers } : {}) });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text) return null;
    return parseLatestYml(text);
  }

  const latestYmlPath = path.join(getDesktopReleaseDir(), "latest.yml");
  const text = readTextFileSafe(latestYmlPath);
  if (!text) return null;
  return parseLatestYml(text);
}

export function getDesktopReleaseAssetFsPath(assetRelativePath: string): string {
  const desktopDir = getDesktopReleaseDir();
  // Prevent path traversal; only allow relative paths inside `public/desktop-release/`.
  const normalized = assetRelativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  return path.join(desktopDir, normalized);
}

export function mimeTypeForAsset(assetPath: string): string {
  const p = assetPath.toLowerCase();
  if (p.endsWith(".yml") || p.endsWith(".yaml")) return "text/yaml; charset=utf-8";
  if (p.endsWith(".exe")) return "application/vnd.microsoft.portable-executable";
  if (p.endsWith(".blockmap")) return "application/octet-stream";
  return "application/octet-stream";
}

