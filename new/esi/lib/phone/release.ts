/**
 * II.I Phone binaries from GitHub Releases (Android APK + iPhone IPA).
 * Same private-repo proxy pattern as Desk.
 */
const DEFAULT_REPO = "nanaabat/nana";
const DEFAULT_TAG = "ii1-phone-test";
const DEFAULT_APK = "II.I-Phone.apk";
const DEFAULT_IPA = "II.I-Phone.ipa";

export type Ii1PhoneBinaryKind = "android" | "ios";

export function ii1PhoneReleaseTag(): string {
  return (process.env.ESI_II1_PHONE_RELEASE_TAG || DEFAULT_TAG).trim() || DEFAULT_TAG;
}

export function ii1PhoneGithubRepo(): string {
  return (
    process.env.ESI_II1_PHONE_GITHUB_REPO ||
    process.env.GITHUB_REPOSITORY ||
    DEFAULT_REPO
  ).trim() || DEFAULT_REPO;
}

export function ii1PhoneAssetName(kind: Ii1PhoneBinaryKind = "android"): string {
  if (kind === "ios") {
    return (process.env.ESI_II1_PHONE_IPA_NAME || DEFAULT_IPA).trim() || DEFAULT_IPA;
  }
  return (process.env.ESI_II1_PHONE_ASSET_NAME || DEFAULT_APK).trim() || DEFAULT_APK;
}

function releaseAuthToken(): string | null {
  const token = (
    process.env.ESI_II1_PHONE_RELEASE_AUTH_TOKEN ||
    process.env.ESI_DESKTOP_RELEASE_AUTH_TOKEN ||
    ""
  ).trim();
  return token.length > 0 ? token : null;
}

export type Ii1PhoneBinaryMeta = {
  available: true;
  kind: Ii1PhoneBinaryKind;
  tag: string;
  filename: string;
  assetId: number;
};

async function getBinaryMeta(
  kind: Ii1PhoneBinaryKind,
): Promise<Ii1PhoneBinaryMeta | { available: false; error: string }> {
  const token = releaseAuthToken();
  const [owner, repo] = ii1PhoneGithubRepo().split("/");
  const tag = ii1PhoneReleaseTag();
  if (!owner || !repo) {
    return { available: false, error: "II.I Phone GitHub repo is not configured." };
  }
  if (!token) {
    return {
      available: false,
      error: "II.I Phone download needs ESI_II1_PHONE_RELEASE_AUTH_TOKEN or ESI_DESKTOP_RELEASE_AUTH_TOKEN.",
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
  const wanted = ii1PhoneAssetName(kind).toLowerCase();
  const ext = kind === "ios" ? ".ipa" : ".apk";
  const asset =
    (json.assets ?? []).find((a) => String(a.name || "").toLowerCase() === wanted) ||
    (json.assets ?? []).find((a) => String(a.name || "").toLowerCase().endsWith(ext));
  if (!asset?.id || !asset.name) {
    return {
      available: false,
      error:
        kind === "ios"
          ? `Release ${tag} has no IPA yet. Wait for the II.I Phone iOS workflow (virtual Mac).`
          : `Release ${tag} has no APK asset.`,
    };
  }
  return { available: true, kind, tag, filename: asset.name, assetId: asset.id };
}

async function fetchBinary(
  kind: Ii1PhoneBinaryKind,
): Promise<{ filename: string; body: ArrayBuffer } | { error: string }> {
  const meta = await getBinaryMeta(kind);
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
    return { error: `${kind === "ios" ? "IPA" : "APK"} download failed (${res.status}).` };
  }
  return { filename: meta.filename, body: await res.arrayBuffer() };
}

/** @deprecated Prefer getIi1PhoneBinaryMeta("android") */
export type Ii1PhoneApkMeta = Omit<Ii1PhoneBinaryMeta, "kind"> & { available: true };

export async function getIi1PhoneApkMeta(): Promise<Ii1PhoneApkMeta | { available: false; error: string }> {
  const meta = await getBinaryMeta("android");
  if (!meta.available) return meta;
  return { available: true, tag: meta.tag, filename: meta.filename, assetId: meta.assetId };
}

export async function fetchIi1PhoneApk(): Promise<{ filename: string; body: ArrayBuffer } | { error: string }> {
  return fetchBinary("android");
}

export async function getIi1PhoneIpaMeta(): Promise<Ii1PhoneBinaryMeta | { available: false; error: string }> {
  return getBinaryMeta("ios");
}

export async function fetchIi1PhoneIpa(): Promise<{ filename: string; body: ArrayBuffer } | { error: string }> {
  return fetchBinary("ios");
}

export const getIi1PhoneBinaryMeta = getBinaryMeta;
export const fetchIi1PhoneBinary = fetchBinary;
