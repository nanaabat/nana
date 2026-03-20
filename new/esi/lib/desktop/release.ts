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
  // Works for generic bearer-protected buckets and GitHub API calls.
  return {
    Authorization: `Bearer ${token}`,
  };
}

type GitHubReleaseRef = {
  owner: string;
  repo: string;
  tag: string;
};

function parseGitHubReleaseBaseUrl(baseUrl: string): GitHubReleaseRef | null {
  // Example:
  // https://github.com/<owner>/<repo>/releases/download/<tag>
  const m = baseUrl.match(
    /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/releases\/download\/([^/]+)\/?$/i
  );
  if (!m) return null;
  const [, owner, repo, tag] = m;
  return { owner, repo, tag };
}

type GitHubReleaseAsset = {
  id: number;
  name: string;
};

async function fetchGitHubReleaseByTag(ref: GitHubReleaseRef): Promise<GitHubReleaseAsset[] | null> {
  const token = getDesktopReleaseAuthToken();
  if (!token) return null;

  const releaseUrl = `https://api.github.com/repos/${ref.owner}/${ref.repo}/releases/tags/${encodeURIComponent(ref.tag)}`;
  const res = await fetch(releaseUrl, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { assets?: Array<{ id?: number; name?: string }> };
  const assets = (json.assets ?? [])
    .filter((a) => typeof a.id === "number" && typeof a.name === "string")
    .map((a) => ({ id: a.id as number, name: a.name as string }));
  return assets;
}

function normalizeAssetName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Compare filenames allowing dash vs space differences (e.g. NSIS vs YAML naming). */
function looseAssetNameEqual(a: string, b: string): boolean {
  const na = normalizeAssetName(a).replace(/-/g, " ");
  const nb = normalizeAssetName(b).replace(/-/g, " ");
  return na === nb;
}

function findGitHubAssetByName(assets: GitHubReleaseAsset[], wantedName: string): GitHubReleaseAsset | null {
  const trimmed = wantedName.trim();
  if (!trimmed) return null;

  const exact = assets.find((a) => a.name === trimmed);
  if (exact) return exact;

  const wantNorm = normalizeAssetName(trimmed);
  const ci = assets.find((a) => normalizeAssetName(a.name) === wantNorm);
  if (ci) return ci;

  const loose = assets.find((a) => looseAssetNameEqual(a.name, trimmed));
  if (loose) return loose;

  const versionMatch = trimmed.match(/(\d+\.\d+\.\d+)/);
  if (versionMatch) {
    const ver = versionMatch[1];
    const candidates = assets.filter(
      (a) =>
        a.name.toLowerCase().endsWith(".exe") &&
        a.name.includes(ver) &&
        (a.name.toLowerCase().includes("setup") || a.name.toLowerCase().includes("esi"))
    );
    if (candidates.length === 1) return candidates[0];
  }

  return null;
}

async function fetchGitHubReleaseAssetByName(
  ref: GitHubReleaseRef,
  assetName: string
): Promise<Response | null> {
  const token = getDesktopReleaseAuthToken();
  if (!token) return null;

  const assets = await fetchGitHubReleaseByTag(ref);
  if (!assets) return null;
  const basename = assetName.replace(/^.*[\\/]/, "");
  const asset = findGitHubAssetByName(assets, basename);
  if (!asset) return null;

  const assetUrl = `https://api.github.com/repos/${ref.owner}/${ref.repo}/releases/assets/${asset.id}`;
  const res = await fetch(assetUrl, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/octet-stream",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "follow",
  });
  if (!res.ok) return null;
  return res;
}

export async function fetchDesktopReleaseAsset(
  remoteBaseUrl: string,
  assetRelativePath: string
): Promise<Response | null> {
  const normalizedAsset = assetRelativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  const githubRef = parseGitHubReleaseBaseUrl(remoteBaseUrl);

  if (githubRef) {
    // For GitHub private repos, fetch via Releases API by asset name.
    const byApi = await fetchGitHubReleaseAssetByName(githubRef, normalizedAsset);
    if (byApi) return byApi;
  }

  // Generic URL fallback (public assets or non-GitHub stores).
  // Encode each path segment so filenames with spaces (e.g. "Esi Setup 1.2.3.exe") work.
  const headers = buildDesktopReleaseFetchHeaders();
  const encodedPath = normalizedAsset
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const url = `${remoteBaseUrl.replace(/\/+$/, "")}/${encodedPath}`;
  const res = await fetch(url, { cache: "no-store", ...(headers ? { headers } : {}) });
  if (!res.ok) return null;
  return res;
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

  // Our contract prefers an explicit `path:` key (quoted or unquoted).
  const pathMatch = latestYmlText.match(/^\s*path:\s*(.+?)\s*$/m);
  let installerPath = pathMatch?.[1]?.trim() ?? "";
  if (installerPath.startsWith('"') && installerPath.endsWith('"')) {
    installerPath = installerPath.slice(1, -1).trim();
  }
  if (installerPath.startsWith("'") && installerPath.endsWith("'")) {
    installerPath = installerPath.slice(1, -1).trim();
  }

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
    const res = await fetchDesktopReleaseAsset(remoteBase, "latest.yml");
    if (!res) return null;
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

/**
 * For troubleshooting 404 installer issues: list asset filenames on the GitHub release
 * (same tag as ESI_DESKTOP_RELEASE_BASE_URL). Requires ESI_DESKTOP_RELEASE_AUTH_TOKEN.
 */
export async function listGitHubReleaseAssetNames(remoteBaseUrl: string): Promise<string[] | null> {
  const ref = parseGitHubReleaseBaseUrl(remoteBaseUrl);
  if (!ref) return null;
  const assets = await fetchGitHubReleaseByTag(ref);
  if (!assets) return null;
  return assets.map((a) => a.name);
}

export function mimeTypeForAsset(assetPath: string): string {
  const p = assetPath.toLowerCase();
  if (p.endsWith(".yml") || p.endsWith(".yaml")) return "text/yaml; charset=utf-8";
  if (p.endsWith(".exe")) return "application/vnd.microsoft.portable-executable";
  if (p.endsWith(".blockmap")) return "application/octet-stream";
  return "application/octet-stream";
}

