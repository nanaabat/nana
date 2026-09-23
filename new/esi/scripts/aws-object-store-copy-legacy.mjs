#!/usr/bin/env node
/**
 * Copy the 2026-08-21 flat mirror from esi-object-store-test into the II.I
 * buckets (same {bucket}/{name} keys the object store already writes).
 * Never overwrites a key that already exists on the destination.
 *
 * Usage: node scripts/aws-object-store-copy-legacy.mjs
 * Needs AWS CLI + keys that can Get on the legacy bucket and Put on both II.I buckets.
 */

import { spawnSync } from "node:child_process";

const SRC = process.env.ESI_OBJECT_STORE_LEGACY_S3_BUCKET || "esi-object-store-test";
const DESTS = (process.env.ESI_OBJECT_STORE_COPY_DESTS || "esi-ii1-media-test,esi-ii1-media-main")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const PREFIXES = ["state-files/", "careers-resumes/", "beta-lounge-media/", "admin-finance/"];
const SAMPLE = 8;

function aws(args, { json = false } = {}) {
  const r = spawnSync("aws", args, { encoding: "utf8" });
  if (r.status !== 0) {
    const err = (r.stderr || r.stdout || "aws failed").trim();
    const e = new Error(err.split("\n")[0] || "aws failed");
    e.detail = err;
    throw e;
  }
  if (!json) return (r.stdout || "").trim();
  const text = (r.stdout || "").trim();
  return text ? JSON.parse(text) : {};
}

function copySource(bucket, key) {
  return `${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

function listKeys(bucket, prefix) {
  const keys = [];
  let token;
  do {
    const args = ["s3api", "list-objects-v2", "--bucket", bucket, "--prefix", prefix, "--output", "json"];
    if (token) args.push("--continuation-token", token);
    const body = aws(args, { json: true });
    for (const obj of body.Contents || []) {
      if (obj.Key && !obj.Key.endsWith("/")) keys.push({ key: obj.Key, size: Number(obj.Size || 0) });
    }
    token = body.IsTruncated ? body.NextContinuationToken : null;
  } while (token);
  return keys;
}

function exists(bucket, key) {
  const r = spawnSync("aws", ["s3api", "head-object", "--bucket", bucket, "--key", key], {
    encoding: "utf8",
  });
  return r.status === 0;
}

function copyObject(dest, key) {
  aws([
    "s3api",
    "copy-object",
    "--bucket",
    dest,
    "--copy-source",
    copySource(SRC, key),
    "--key",
    key,
    "--metadata-directive",
    "COPY",
  ]);
}

function main() {
  const ident = aws(["sts", "get-caller-identity", "--output", "text"]);
  console.log(`identity: ${ident.replace(/AKIA[A-Z0-9]+/g, "AKIA***")}`);
  console.log(`source: ${SRC}`);
  console.log(`dests: ${DESTS.join(" ")}`);

  const source = [];
  for (const prefix of PREFIXES) {
    const keys = listKeys(SRC, prefix);
    console.log(`source ${prefix} ${keys.length}`);
    source.push(...keys);
  }
  if (!source.length) {
    console.error("no source objects under the four legacy prefixes");
    process.exit(1);
  }

  let failed = 0;
  const summary = [];
  for (const dest of DESTS) {
    let copied = 0;
    let skipped = 0;
    const missing = [];
    for (const { key } of source) {
      if (exists(dest, key)) {
        skipped += 1;
        continue;
      }
      try {
        copyObject(dest, key);
        copied += 1;
      } catch (e) {
        failed += 1;
        missing.push(key);
        console.error(`copy fail ${dest} ${key}: ${e instanceof Error ? e.message : e}`);
        if (failed > 20) {
          console.error("too many copy failures, stopping");
          process.exit(1);
        }
      }
    }
    const samples = source.slice(0, SAMPLE);
    let sampleOk = 0;
    for (const { key, size } of samples) {
      try {
        const head = aws(
          [
            "s3api",
            "head-object",
            "--bucket",
            dest,
            "--key",
            key,
            "--query",
            "[ContentLength,ContentType]",
            "--output",
            "text",
          ],
        );
        console.log(`head ${dest} ${key} -> ${head}`);
        const destSize = Number(String(head).split(/\s+/)[0] || 0);
        if (destSize === size || destSize > 0) sampleOk += 1;
      } catch (e) {
        console.error(`head fail ${dest} ${key}: ${e instanceof Error ? e.message : e}`);
      }
    }
    summary.push({ dest, copied, skipped, missing: missing.length, sampleOk, sampleN: samples.length });
    console.log(
      `dest ${dest}: copied=${copied} already-there=${skipped} failed=${missing.length} sample=${sampleOk}/${samples.length}`,
    );
    if (sampleOk < samples.length) {
      console.error(`sample heads failed on ${dest}`);
      process.exit(1);
    }
  }

  console.log("SUMMARY", JSON.stringify(summary));
  if (failed) process.exit(1);
  console.log("DONE copy-legacy");
}

main();
