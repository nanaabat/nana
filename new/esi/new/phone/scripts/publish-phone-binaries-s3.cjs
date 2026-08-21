#!/usr/bin/env node
/**
 * Publish II.I Phone APK/IPA from GitHub Releases into II.I media S3.
 * Used by CI so /api/phone/download/* works without a GitHub PAT on Vercel.
 *
 * Env: GITHUB_TOKEN (or GH_TOKEN), ESI_II1_MEDIA_S3_*, optional ESI_II1_PHONE_RELEASE_TAG
 * Optional: ESI_II1_PHONE_S3_BUCKETS=esi-ii1-media-test,esi-ii1-media-main
 */
const { PutObjectCommand, S3Client } = require("@aws-sdk/client-s3");
const path = require("path");

const TAG = (process.env.ESI_II1_PHONE_RELEASE_TAG || "ii1-phone-test").trim();
const REPO = (process.env.ESI_II1_PHONE_GITHUB_REPO || process.env.GITHUB_REPOSITORY || "nanaabat/nana").trim();
const BUCKETS = (
  process.env.ESI_II1_PHONE_S3_BUCKETS ||
  process.env.ESI_II1_MEDIA_S3_BUCKET ||
  ""
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const REGION = (process.env.ESI_II1_MEDIA_S3_REGION || process.env.AWS_REGION || "us-east-2").trim();
const ACCESS = (process.env.ESI_II1_MEDIA_AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID || "").trim();
const SECRET = (
  process.env.ESI_II1_MEDIA_AWS_SECRET_ACCESS_KEY ||
  process.env.AWS_SECRET_ACCESS_KEY ||
  ""
).trim();
const GH = (process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "").trim();

const ASSETS = [
  { kind: "android", name: "II.I-Phone.apk", type: "application/vnd.android.package-archive" },
  { kind: "ios", name: "II.I-Phone.ipa", type: "application/octet-stream" },
];

if (!BUCKETS.length || !ACCESS || !SECRET) {
  console.error("Missing ESI_II1_MEDIA_S3_* credentials / buckets");
  process.exit(1);
}
if (!GH) {
  console.error("Missing GITHUB_TOKEN / GH_TOKEN");
  process.exit(1);
}

const s3 = new S3Client({
  region: REGION,
  credentials: { accessKeyId: ACCESS, secretAccessKey: SECRET },
});

async function githubJson(url) {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${GH}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

async function downloadAsset(assetId, name) {
  const url = `https://api.github.com/repos/${REPO}/releases/assets/${assetId}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${GH}`,
      Accept: "application/octet-stream",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`download ${name} -> ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const release = await githubJson(
    `https://api.github.com/repos/${REPO}/releases/tags/${encodeURIComponent(TAG)}`,
  );
  const assets = Array.isArray(release.assets) ? release.assets : [];
  let uploaded = 0;

  for (const want of ASSETS) {
    const asset =
      assets.find((a) => String(a.name) === want.name) ||
      assets.find((a) => String(a.name || "").toLowerCase().endsWith(path.extname(want.name)));
    if (!asset?.id) {
      console.warn(`skip ${want.name}: not on release ${TAG}`);
      continue;
    }
    const body = await downloadAsset(asset.id, want.name);
    const key = `phone-release/${want.name}`;
    for (const bucket of BUCKETS) {
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: want.type,
          CacheControl: "public, max-age=300",
        }),
      );
      console.log(`ok  s3://${bucket}/${key} (${body.length} bytes)`);
      uploaded += 1;
    }
  }

  if (!uploaded) {
    console.error(`No phone binaries uploaded from ${TAG}`);
    process.exit(1);
  }
  console.log(`published ${uploaded} phone binary object(s) to S3`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
