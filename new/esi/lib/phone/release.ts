/**
 * II.I Phone Android APK from GitHub Releases (same private-repo proxy as Desk).
 */
const DEFAULT_REPO = "nanaabat/nana";
const DEFAULT_TAG = "ii1-phone-test";
const DEFAULT_ASSET = "II.I-Phone.apk";

export function ii1PhoneReleaseTag(): string {
  return (process.env.ESI_II1_PHONE_RELEASE_TAG || DEFAULT_TAG).trim() || DEFAULT_TAG;
}

export function ii1PhoneGithubRepo(): string {
  return (process.env.ESI_II1_PHONE_GITHUB_REPO || process.env.GITHUB_REPOSITORY || DEFAULT_REPO).trim() || DEFAULT_REPO;
}

export function ii1PhoneAssetName(): string {
  return (process.env.ESI_II1_PHONE_ASSET_NAME || DEFAULT_ASSET).trim() || DEFAULT_ASSET;
}

function releaseAuthToken(): string | null {
  const token = (
    process.env.ESI_II1_PHONE_RELEASE_AUTH_TOKEN ||
    process.env.ESI_DESKTOP_RELEASE_AUTH_TOKEN ||
    ""
  ).trim();
  return token.length > 0 ? token : null;
}

export type Ii1PhoneApkMeta = {
  available: true;
  tag: string;
  filename: string;
  assetId: number;
};

export async function getIi1PhoneApkMeta(): Promise<Ii1PhoneApkMeta | { available: false; error: string }> {
  const token = releaseAuthToken();
  const [owner, repo] = ii1PhoneGithubRepo().split("/");
  const tag = ii1PhoneReleaseTag();
  if (!owner || !repo) {
    return { available: false, error: "II.I Phone GitHub repo is not configured." };
  }
  if (!token) {
    return {
      available: false,
      error: "II.I Phone APK proxy needs ESI_II1_PHONE_RELEASE_AUTH_TOKEN or ESI_DESKTOP_RELEASE_AUTH_TOKEN.",
    };
  }

  const releaseUrl = `https://api.github.com/repos/${owner}/${repo}/releases/tags/${encodeURIComponent(tag)}`;
  const res = await fetch(releaseUrl, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    return {
      available: false,
      error: `No II.I Phone release for tag ${tag} (${res.status}).`,
    };
  }
  const json = (await res.json()) as { assets?: Array<{ id?: number; name?: string }> };
  const wanted = ii1PhoneAssetName().toLowerCase();
  const asset =
    (json.assets ?? []).find((a) => String(a.name || "").toLowerCase() === wanted) ||
    (json.assets ?? []).find((a) => String(a.name || "").toLowerCase().endsWith(".apk"));
  if (!asset?.id || !asset.name) {
    return { available: false, error: `Release ${tag} has no APK asset.` };
  }
  return { available: true, tag, filename: asset.name, assetId: asset.id };
}

export async function fetchIi1PhoneApk(): Promise<{ filename: string; body: ArrayBuffer } | { error: string }> {
  const meta = await getIi1PhoneApkMeta();
  if (!meta.available) return { error: meta.error };
  const token = releaseAuthToken();
  if (!token) return { error: "Missing release auth token." };
  const [owner, repo] = ii1PhoneGithubRepo().split("/");
  const assetUrl = `https://api.github.com/repos/${owner}/${repo}/releases/assets/${meta.assetId}`;
  const res = await fetch(assetUrl, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/octet-stream",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "follow",
  });
  if (!res.ok) {
    return { error: `APK download failed (${res.status}).` };
  }
  return { filename: meta.filename, body: await res.arrayBuffer() };
}
