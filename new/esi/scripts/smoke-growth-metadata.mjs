#!/usr/bin/env node
/**
 * Growth surface link-preview smoke (Open Graph / Twitter meta).
 * Does NOT post to any social network.
 *
 * Usage:
 *   node scripts/smoke-growth-metadata.mjs
 *   node scripts/smoke-growth-metadata.mjs --base https://p4x2q8.tryesi.com
 */

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const BASE = (
  (baseIdx >= 0 ? args[baseIdx + 1] : null) ||
  process.env.SMOKE_BASE ||
  process.env.PROD_BASE ||
  process.env.PREVIEW_BASE ||
  "https://esixvv.com"
).replace(/\/$/, "");

const PATHS = [
  "/",
  "/careers",
  "/join-beta",
  "/beta",
  "/beta-leads",
  "/contact-sales",
  "/enterprise",
  "/pricing",
];

let failed = 0;

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  failed += 1;
}

function ok(msg) {
  console.log(`OK: ${msg}`);
}

function attrMeta(html, attr, key) {
  const re = new RegExp(
    `<meta[^>]+${attr}=["']${key}["'][^>]+content=["']([^"']+)["']`,
    "i",
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${attr}=["']${key}["']`,
    "i",
  );
  const m = html.match(re) || html.match(re2);
  return m ? m[1].trim() : null;
}

function titleText(html) {
  const m = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  return m ? m[1].trim() : null;
}

async function checkPath(path) {
  const url = `${BASE}${path}`;
  const res = await fetch(url, {
    redirect: "follow",
    headers: { Accept: "text/html", "User-Agent": "esi-growth-metadata-smoke/1.0" },
  });
  if (res.status !== 200) {
    fail(`${path} → HTTP ${res.status}`);
    return;
  }
  const html = await res.text();
  const title = titleText(html);
  if (!title || !/(?:esi|doud)/i.test(title)) {
    fail(`${path}: missing or unexpected <title> (${title || "none"})`);
  }

  const ogTitle = attrMeta(html, "property", "og:title");
  const ogDesc = attrMeta(html, "property", "og:description");
  const ogUrl = attrMeta(html, "property", "og:url");
  const ogImage = attrMeta(html, "property", "og:image");
  const twCard = attrMeta(html, "name", "twitter:card");

  if (!ogTitle) fail(`${path}: missing og:title`);
  if (!ogDesc) fail(`${path}: missing og:description`);
  if (!ogUrl) fail(`${path}: missing og:url`);
  if (!ogImage) {
    fail(`${path}: missing og:image`);
  } else if (!/^https:\/\//i.test(ogImage)) {
    fail(`${path}: og:image is not absolute https (${ogImage})`);
  }
  if (twCard !== "summary_large_image" && twCard !== "summary") {
    fail(`${path}: twitter:card expected summary_large_image, got ${twCard || "none"}`);
  }

  if (ogTitle && ogDesc && ogUrl && ogImage && /^https:\/\//i.test(ogImage) && twCard) {
    ok(`${path} → title + og + twitter`);
  }
}

async function main() {
  console.log(`Growth metadata smoke against ${BASE}`);
  for (const path of PATHS) {
    try {
      await checkPath(path);
    } catch (e) {
      fail(`${path}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (failed) {
    console.error(`\n${failed} check(s) failed`);
    process.exit(1);
  }
  console.log("\nAll growth metadata checks passed");
}

main();
