#!/usr/bin/env node
/**
 * Delete the stale Stripe TEST webhook that points at esi-main.vercel.app.
 * Live tryesi.com webhooks are untouched (requires sk_test_*, not sk_live_*).
 *
 * Usage:
 *   STRIPE_SECRET_KEY=sk_test_... node scripts/cleanup-stale-stripe-test-webhook.mjs
 *   # or put STRIPE_SECRET_KEY in .env.test.local
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

const STALE_URL = "https://esi-main.vercel.app/api/billing/webhooks/stripe";

function loadEnvFile(name) {
  const file = path.join(ROOT, name);
  const out = {};
  if (!fs.existsSync(file)) return out;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i <= 0) continue;
    let val = line.slice(i + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[line.slice(0, i)] = val;
  }
  return out;
}

async function stripeRequest(secretKey, method, pathSuffix) {
  const res = await fetch(`https://api.stripe.com/v1${pathSuffix}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
    },
  });
  const json = await res.json();
  if (json.error) {
    throw new Error(json.error.message || "Stripe API error");
  }
  return json;
}

async function main() {
  const fromEnv =
    process.env.STRIPE_SECRET_KEY?.trim() ||
    loadEnvFile(".env.test.local").STRIPE_SECRET_KEY?.trim() ||
    loadEnvFile(".env.local").STRIPE_SECRET_KEY?.trim() ||
    "";

  if (!fromEnv) {
    console.error(
      "Missing STRIPE_SECRET_KEY. Set env or .env.test.local with sk_test_...",
    );
    process.exit(1);
  }
  if (!fromEnv.startsWith("sk_test_")) {
    console.error(
      "Refusing to run: key is not sk_test_*. This cleanup is test-mode only.",
    );
    process.exit(1);
  }

  const listed = await stripeRequest(fromEnv, "GET", "/webhook_endpoints?limit=100");
  const endpoints = listed.data ?? [];
  console.log(`Test-mode webhooks found: ${endpoints.length}`);
  for (const ep of endpoints) {
    console.log(`  ${ep.id}  status=${ep.status}  ${ep.url}`);
  }

  const stale = endpoints.filter((e) => e.url === STALE_URL);
  if (stale.length === 0) {
    console.log(`\nNo stale endpoint for ${STALE_URL}`);
    return;
  }

  for (const ep of stale) {
    await stripeRequest(fromEnv, "DELETE", `/webhook_endpoints/${ep.id}`);
    console.log(`Deleted ${ep.id} → ${ep.url} (was ${ep.status})`);
  }

  console.log("\nDone. Live tryesi.com webhooks were not modified.");
  console.log(
    "Optional: keep test traffic on esi-test / p4x2q8, not esi-main.vercel.app.",
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
