/**
 * II.I Phone binaries: prefer II.I media S3 (product download),
 * fall back to private GitHub Releases when a release auth token is set.
 */
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import {
  ii1MediaS3Bucket,
  ii1MediaS3Configured,
  ii1MediaS3Region,
  ii1PhoneSignedGetSeconds,
  signedIi1S3MediaGetUrl,
} from "@/lib/media/ii1-s3-media";

const DEFAULT_REPO = "nanaabat/nana";
const DEFAULT_TAG = "ii1-phone-test";
const DEFAULT_APK = "II.I-Phone.apk";
const DEFAULT_IPA = "II.I-Phone.ipa";
const S3_PREFIX = "phone-release";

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

export function ii1PhoneS3ObjectKey(kind: Ii1PhoneBinaryKind): string {
  return `${S3_PREFIX}/${ii1PhoneAssetName(kind)}`;
}

function releaseAuthToken(): string | null {
  const token = (
    process.env.ESI_II1_PHONE_RELEASE_AUTH_TOKEN ||
    process.env.ESI_DESKTOP_RELEASE_AUTH_TOKEN ||
    ""
  ).trim();
  return token.length > 0 ? token : null;
}

function s3Client(): S3Client {
  return new S3Client({
    region: ii1MediaS3Region(),
    credentials: {
      accessKeyId: (process.env.ESI_II1_MEDIA_AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID || "").trim(),
      secretAccessKey: (
        process.env.ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY ||
        process.env.AWS_SECRET_ACCESS_KEY ||
        ""
      ).trim(),
    },
  });
}

export type Ii1PhoneBinaryMeta = {
  available: true;
  kind: Ii1PhoneBinaryKind;
  tag: string;
  filename: string;
  source: "s3" | "github";
  assetId?: number;
};

async function s3HasBinary(kind: Ii1PhoneBinaryKind): Promise<boolean> {
  if (!ii1MediaS3Configured()) return false;
  const bucket = ii1MediaS3Bucket();
  try {
    await s3Client().send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: ii1PhoneS3ObjectKey(kind),
      }),
    );
    return true;
  } catch {
    return false;
  }
}

async function redirectFromS3(
  kind: Ii1PhoneBinaryKind,
): Promise<{ filename: string; redirectUrl: string } | { error: string }> {
  const filename = ii1PhoneAssetName(kind);
  try {
    const redirectUrl = await signedIi1S3MediaGetUrl(
      ii1PhoneS3ObjectKey(kind),
      ii1PhoneSignedGetSeconds(),
    );
    return { filename, redirectUrl };
  } catch {
    return { error: `${filename} is not published to phone release storage yet.` };
  }
}

/** Upload a local binary into the II.I media bucket (CI). */
export async function putIi1PhoneBinaryToS3(input: {
  kind: Ii1PhoneBinaryKind;
  body: Buffer;
}): Promise<string> {
  if (!ii1MediaS3Configured()) {
    throw new Error("II.I media S3 is not configured");
  }
  const key = ii1PhoneS3ObjectKey(input.kind);
  const contentType =
    input.kind === "ios"
      ? "application/octet-stream"
      : "application/vnd.android.package-archive";
  await s3Client().send(
    new PutObjectCommand({
      Bucket: ii1MediaS3Bucket(),
      Key: key,
      Body: input.body,
      ContentType: contentType,
      CacheControl: "public, max-age=300",
    }),
  );
  return key;
}

async function getGithubMeta(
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
      error: "II.I Phone download needs phone release storage or ESI_DESKTOP_RELEASE_AUTH_TOKEN.",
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
          ? `Release ${tag} has no IPA yet.`
          : `Release ${tag} has no APK asset.`,
    };
  }
  return {
    available: true,
    kind,
    tag,
    filename: asset.name,
    source: "github",
    assetId: asset.id,
  };
}

async function getBinaryMeta(
  kind: Ii1PhoneBinaryKind,
): Promise<Ii1PhoneBinaryMeta | { available: false; error: string }> {
  if (await s3HasBinary(kind)) {
    return {
      available: true,
      kind,
      tag: ii1PhoneReleaseTag(),
      filename: ii1PhoneAssetName(kind),
      source: "s3",
    };
  }
  return getGithubMeta(kind);
}

export type Ii1PhoneBinaryDownload =
  | { filename: string; redirectUrl: string }
  | { filename: string; body: ArrayBuffer }
  | { error: string };

async function fetchBinary(kind: Ii1PhoneBinaryKind): Promise<Ii1PhoneBinaryDownload> {
  if (await s3HasBinary(kind)) {
    return redirectFromS3(kind);
  }

  const meta = await getGithubMeta(kind);
  if (!meta.available) return { error: meta.error };
  const token = releaseAuthToken();
  if (!token) {
    return {
      error: "II.I Phone download needs phone release storage (S3) or ESI_DESKTOP_RELEASE_AUTH_TOKEN.",
    };
  }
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
export type Ii1PhoneApkMeta = {
  available: true;
  tag: string;
  filename: string;
  assetId?: number;
  source?: "s3" | "github";
};

export async function getIi1PhoneApkMeta(): Promise<Ii1PhoneApkMeta | { available: false; error: string }> {
  const meta = await getBinaryMeta("android");
  if (!meta.available) return meta;
  return {
    available: true,
    tag: meta.tag,
    filename: meta.filename,
    assetId: meta.assetId,
    source: meta.source,
  };
}

export async function fetchIi1PhoneApk(): Promise<Ii1PhoneBinaryDownload> {
  return fetchBinary("android");
}

export async function getIi1PhoneIpaMeta(): Promise<Ii1PhoneBinaryMeta | { available: false; error: string }> {
  return getBinaryMeta("ios");
}

export async function fetchIi1PhoneIpa(): Promise<Ii1PhoneBinaryDownload> {
  return fetchBinary("ios");
}

export const getIi1PhoneBinaryMeta = getBinaryMeta;
export const fetchIi1PhoneBinary = fetchBinary;
