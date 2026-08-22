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
  /**
   * electron-builder `latest.yml` often includes a base64-encoded SHA-512 of the installer.
   * Used for transparency / manual verification in the web UI.
   */
  sha512?: string | null;
  /**
   * Parsed from artifact name `Esi-Windows-<arch>-Setup-<version>.exe` when present.
   */
  installerArch?: "x64" | "ia32" | "arm64" | null;
};

/** Infer CPU architecture from our Windows installer filename convention. */
export function inferInstallerArchFromFilename(pathOrName: string): "x64" | "ia32" | "arm64" | null {
  const base = pathOrName.replace(/\\/g, "/").split("/").pop() ?? pathOrName;
  const lower = base.toLowerCase();
  if (lower.includes("windows-ia32-setup") || /esi-windows-ia32-/i.test(base)) return "ia32";
  if (lower.includes("windows-arm64-setup") || /esi-windows-arm64-/i.test(base)) return "arm64";
  if (lower.includes("windows-x64-setup") || /esi-windows-x64-/i.test(base)) return "x64";
  return null;
}

export function installerArchLabel(arch: "x64" | "ia32" | "arm64" | null | undefined): string {
  switch (arch) {
    case "x64":
      return "64-bit (x64)";
    case "ia32":
      return "32-bit (x86 / ia32)";
    case "arm64":
      return "ARM64";
    default:
      return "Unknown (check filename)";
  }
}

export function installerArchShortHint(arch: "x64" | "ia32" | "arm64" | null | undefined): string {
  switch (arch) {
    case "x64":
      return "Matches almost all Windows 10/11 PCs (64-bit Windows).";
    case "ia32":
      return "Only for PCs running 32-bit Windows (uncommon today).";
    case "arm64":
      return "For Windows on ARM64 devices.";
    default:
      return "Compare the filename to your PC’s “System type” in Windows Settings.";
  }
}

/** Last path segment of an installer path (filename). */
export function installerFilenameFromPath(installerPath: string): string {
  const normalized = installerPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const seg = normalized.split("/").pop();
  return seg && seg.length > 0 ? seg : "Esi-Setup.exe";
}

/**
 * MIME for serving downloads. Prefer `application/octet-stream` for `.exe` so clients
 * treat the payload as generic binary (helps some browser / AV heuristics vs PE-specific types).
 */
export function downloadContentTypeForAsset(assetPath: string): string {
  const p = assetPath.toLowerCase();
  if (p.endsWith(".yml") || p.endsWith(".yaml")) return "text/yaml; charset=utf-8";
  return "application/octet-stream";
}

function getDesktopReleaseDir(): string {
  return path.join(process.cwd(), "public", "desktop-release");
}

export function getDesktopReleaseBaseUrl(): string | null {
  const v = process.env.ESI_DESKTOP_RELEASE_BASE_URL;
  if (v && v.trim()) {
    // Normalize by removing trailing slashes.
    return v.replace(/\/+$/, "");
  }

  // Default GitHub release channel when env was cleared (e.g. during auth cutover).
  // Private repos still need ESI_DESKTOP_RELEASE_AUTH_TOKEN.
  const ownerRepo = (process.env.ESI_DESKTOP_RELEASE_GITHUB_REPO || "nanaabat/nana").trim();
  if (!ownerRepo || ownerRepo.includes("://")) return null;
  const tier = (process.env.NEXT_PUBLIC_ESI_SITE_TIER || "").trim().toLowerCase();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").toLowerCase();
  const useTest =
    tier === "test" ||
    appUrl.includes("esi-test") ||
    appUrl.includes("m7k9n2.tryesi.com");
  const useMain =
    tier === "main" ||
    tier === "prod" ||
    tier === "production" ||
    appUrl.includes("tryesi.com") ||
    appUrl.includes("p4x2q8.tryesi.com") ||
    appUrl.includes("esi-main");
  if (useTest) {
    return `https://github.com/${ownerRepo}/releases/download/desktop-test`;
  }
  if (useMain) {
    return `https://github.com/${ownerRepo}/releases/download/desktop-main`;
  }
  return null;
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

  const sha512 = parseSha512FromLatestYml(latestYmlText);
  const installerArch = inferInstallerArchFromFilename(installerPath);

  return { version, installerPath, releaseDate, sha512, installerArch };
}

/**
 * Extract SHA-512 from electron-builder `latest.yml` (base64, one line per key).
 * If multiple keys exist, prefer the longest value (complete hash vs truncated UI).
 */
export function parseSha512FromLatestYml(latestYmlText: string): string | null {
  const matches = [...latestYmlText.matchAll(/^\s*sha512:\s*([A-Za-z0-9+/=]+)/gm)];
  if (matches.length === 0) return null;
  const candidates = matches.map((m) => m[1]?.trim()).filter(Boolean) as string[];
  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => b.length - a.length)[0] ?? null;
}

/**
 * Maps canonical update URLs to one or more on-disk / remote filenames.
 * Prefer `<arch>/latest.yml`; also accept `latest-<arch>.yml` at bucket root (common when publishing flat).
 */
export function resolveUpdateAssetCandidates(assetRelativePath: string): string[] {
  const n = assetRelativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (n === "latest.yml") return ["latest.yml"];
  if (n === "x64/latest.yml") return ["x64/latest.yml", "latest-x64.yml"];
  if (n === "ia32/latest.yml") return ["ia32/latest.yml", "latest-ia32.yml"];
  if (n === "arm64/latest.yml") return ["arm64/latest.yml", "latest-arm64.yml"];
  return [n];
}

async function readRemoteOrLocalFirstYmlText(candidates: string[]): Promise<string | null> {
  const remoteBase = getDesktopReleaseBaseUrl();
  if (remoteBase) {
    for (const c of candidates) {
      const res = await fetchDesktopReleaseAsset(remoteBase, c);
      if (!res) continue;
      const text = await res.text();
      if (text && text.trim().length > 0) return text;
    }
    // Fall through to local so a missing/private remote does not blank the feed
    // when public/desktop-release has channel files (helps existing Desk OTA).
  }
  for (const c of candidates) {
    const text = readTextFileSafe(getDesktopReleaseAssetFsPath(c));
    if (text && text.trim().length > 0) return text;
  }
  return null;
}

/** Read `latest.yml` for a specific Windows CPU channel (separate update feeds). */
export async function readLatestYmlTextForArch(
  arch: "x64" | "ia32" | "arm64"
): Promise<string | null> {
  const candidates = resolveUpdateAssetCandidates(`${arch}/latest.yml`);
  return readRemoteOrLocalFirstYmlText(candidates);
}

export async function readLatestInfoForArch(
  arch: "x64" | "ia32" | "arm64"
): Promise<DesktopLatestInfo | null> {
  const text = await readLatestYmlTextForArch(arch);
  if (!text) return null;
  return parseLatestYml(text);
}

async function readLatestInfoLegacy(): Promise<DesktopLatestInfo | null> {
  const text = await readRemoteOrLocalFirstYmlText(["latest.yml"]);
  if (!text) return null;
  return parseLatestYml(text);
}

/**
 * True if any channel or legacy `latest.yml` is published (used for health / 503 gates).
 */
export async function readLatestInfoAny(): Promise<DesktopLatestInfo | null> {
  for (const arch of ["x64", "ia32", "arm64"] as const) {
    const info = await readLatestInfoForArch(arch);
    if (info) return info;
  }
  return readLatestInfoLegacy();
}

/**
 * Default web + API channel: prefer **x64** (`x64/latest.yml` or `latest-x64.yml`), else legacy root `latest.yml`.
 */
export async function readLatestInfoFromPublic(): Promise<DesktopLatestInfo | null> {
  const x64 = await readLatestInfoForArch("x64");
  if (x64) return x64;
  return readLatestInfoLegacy();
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

