/**
 * Server-only: resolve a Doud Desktop Host installer in the PRIVATE
 * nanaabat/doud GitHub release to a short-lived signed download URL.
 *
 * The browser never sees the repo, the API URL, or the token. It only gets a
 * redirect to GitHub's signed object URL, which expires within minutes.
 *
 * Env (server only):
 *   DOUD_RELEASE_TOKEN  fine-grained PAT, Contents: read on nanaabat/doud
 *                       (draft releases need Contents: read and write; see docs/doud-downloads.md)
 *   DOUD_RELEASE_REPO   default "nanaabat/doud"
 *   DOUD_RELEASE_TAG    e.g. "v0.1.0". Unset or "latest" = latest published release,
 *                       falling back to v0.1.0.
 */

import {
  DOUD_PLATFORM_INFO,
  type DoudDownloadPlatform,
} from "@/lib/doud/download-platforms";

export const DOUD_RELEASE_DEFAULT_REPO = "nanaabat/doud";
export const DOUD_RELEASE_FALLBACK_TAG = "v0.1.0";

type GitHubAsset = { id: number; name: string; size?: number };
type GitHubRelease = { id: number; tag_name: string; draft?: boolean; assets?: GitHubAsset[] };

export type DoudReleaseConfig = {
  token: string | null;
  owner: string;
  repo: string;
  /** null = latest published release. */
  tag: string | null;
};

export function readDoudReleaseConfig(env: NodeJS.ProcessEnv = process.env): DoudReleaseConfig {
  const token = env.DOUD_RELEASE_TOKEN?.trim() || null;
  const ownerRepo = (env.DOUD_RELEASE_REPO?.trim() || DOUD_RELEASE_DEFAULT_REPO).replace(/^\/+|\/+$/g, "");
  const [owner, repo] = ownerRepo.split("/");
  const rawTag = env.DOUD_RELEASE_TAG?.trim() || "";
  const tag = !rawTag || rawTag.toLowerCase() === "latest" ? null : rawTag;
  return {
    token,
    owner: owner || "nanaabat",
    repo: repo || "doud",
    tag,
  };
}

export type DoudAssetResolution =
  | { ok: true; url: string; filename: string; tag: string }
  | {
      ok: false;
      code: "not_configured" | "release_not_found" | "asset_not_found" | "upstream_error";
    };

function apiHeaders(token: string, accept = "application/vnd.github+json"): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "wedoudin-doud-downloads",
  };
}

async function fetchJson<T>(url: string, token: string): Promise<{ status: number; data: T | null }> {
  const res = await fetch(url, { cache: "no-store", headers: apiHeaders(token) });
  if (!res.ok) return { status: res.status, data: null };
  return { status: res.status, data: (await res.json()) as T };
}

/**
 * Published releases resolve by tag. Draft releases are invisible to
 * /releases/tags/{tag}, so fall back to listing (needs a token that can see drafts).
 */
async function findRelease(cfg: DoudReleaseConfig, token: string): Promise<GitHubRelease | null> {
  const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
  const wantedTag = cfg.tag;

  if (!wantedTag) {
    const latest = await fetchJson<GitHubRelease>(`${base}/releases/latest`, token);
    if (latest.data) return latest.data;
  } else {
    const byTag = await fetchJson<GitHubRelease>(`${base}/releases/tags/${encodeURIComponent(wantedTag)}`, token);
    if (byTag.data) return byTag.data;
  }

  const tagToFind = wantedTag ?? DOUD_RELEASE_FALLBACK_TAG;
  const list = await fetchJson<GitHubRelease[]>(`${base}/releases?per_page=30`, token);
  return list.data?.find((r) => r.tag_name === tagToFind) ?? null;
}

/** Resolve a platform to a short-lived signed asset URL (never the public/API URL). */
export async function resolveDoudInstallerUrl(
  platform: DoudDownloadPlatform,
  cfg: DoudReleaseConfig = readDoudReleaseConfig(),
): Promise<DoudAssetResolution> {
  if (!cfg.token) return { ok: false, code: "not_configured" };
  const token = cfg.token;

  let release: GitHubRelease | null;
  try {
    release = await findRelease(cfg, token);
  } catch {
    return { ok: false, code: "upstream_error" };
  }
  if (!release) return { ok: false, code: "release_not_found" };

  const pattern = DOUD_PLATFORM_INFO[platform].assetPattern;
  const asset = (release.assets ?? []).find((a) => pattern.test(a.name));
  if (!asset) return { ok: false, code: "asset_not_found" };

  const assetApi = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/releases/assets/${asset.id}`;
  let res: Response;
  try {
    res = await fetch(assetApi, {
      cache: "no-store",
      redirect: "manual",
      headers: apiHeaders(token, "application/octet-stream"),
    });
  } catch {
    return { ok: false, code: "upstream_error" };
  }

  // GitHub answers 302 with a signed, expiring object-storage URL.
  const location = res.headers.get("location");
  if (res.status >= 300 && res.status < 400 && location && /^https:\/\//i.test(location)) {
    return { ok: true, url: location, filename: asset.name, tag: release.tag_name };
  }
  return { ok: false, code: "upstream_error" };
}
