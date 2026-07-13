#!/usr/bin/env node
/**
 * Smoke: /api/studio/chronicle must not 500 with missing ooo_version (or 404).
 * Unauthenticated → 401 is OK. 500 mentioning ooo_version is a ship blocker.
 *
 * Usage:
 *   node scripts/smoke-studio-chronicle.mjs
 *   node scripts/smoke-studio-chronicle.mjs --base https://tryesi.com
 */
const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const base = (baseIdx >= 0 ? args[baseIdx + 1] : process.env.PROD_BASE || "https://tryesi.com").replace(
  /\/$/,
  "",
);

const url = `${base}/api/studio/chronicle`;
const res = await fetch(url, { redirect: "manual", headers: { accept: "application/json" } });
const text = await res.text();
const snippet = text.slice(0, 400);

process.stdout.write(`${url} → ${res.status}\n${snippet}\n`);

if (res.status === 404) {
  process.stderr.write("[smoke-studio-chronicle] Route missing (404).\n");
  process.exit(1);
}

if (res.status >= 500) {
  process.stderr.write("[smoke-studio-chronicle] Server error on Chronicle API.\n");
  if (/ooo_version/i.test(text)) {
    process.stderr.write(
      "Missing states.ooo_version (or failed fallback). Apply OOO migrations or restore code fallbacks.\n",
    );
  }
  process.exit(1);
}

// 401 unauthorized without session is expected and healthy.
process.stdout.write("[smoke-studio-chronicle] OK\n");
process.exit(0);
