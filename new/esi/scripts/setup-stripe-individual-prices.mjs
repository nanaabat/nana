#!/usr/bin/env node
/**
 * Create (or reuse) Stripe Products + Prices for Individual Pro ladder.
 * Flat list prices: Pro $22.99, Pro Beta $33.99, Pro+ $66.99, Plus $200.99.
 *
 * Usage:
 *   node scripts/setup-stripe-individual-prices.mjs
 *   # loads STRIPE_SECRET_KEY from env, .env.main.local, or .env.local
 *
 * Optional:
 *   --write-env   append price IDs into .env.local
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Stripe from "stripe";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const PLANS = [
  {
    id: "pro",
    env: "STRIPE_PRICE_PRO_MONTHLY",
    name: "Esi Pro",
    key: "pro",
    cents: 2299,
    description:
      "Geometry Object Store. Seal, store, and restore CAD sheets. No invite code required. Billed monthly.",
  },
  {
    id: "pro-beta",
    env: "STRIPE_PRICE_PRO_BETA_MONTHLY",
    name: "Esi Pro Beta",
    key: "pro_beta",
    cents: 3399,
    description:
      "GOS plus all models with Pro Beta usage limits. Invite code required. Billed monthly.",
  },
  {
    id: "pro-plus",
    env: "STRIPE_PRICE_PRO_PLUS_MONTHLY",
    name: "Esi Pro+",
    key: "pro_plus",
    cents: 6699,
    description:
      "GOS plus all models with higher Pro+ usage limits. Invite code required. Billed monthly.",
  },
  {
    id: "plus",
    env: "STRIPE_PRICE_PLUS_MONTHLY",
    name: "Esi Plus",
    key: "plus",
    cents: 20099,
    description:
      "GOS plus all models with ultra Plus usage limits. Invite code required. Billed monthly.",
  },
];

function loadEnvFile(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return {};
  const out = {};
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    out[m[1]] = v;
  }
  return out;
}

function resolveSecret() {
  const fromEnv = process.env.STRIPE_SECRET_KEY?.trim();
  if (fromEnv) return fromEnv;
  for (const file of [".env.main.local", ".env.local", ".env.test.local"]) {
    const v = loadEnvFile(file).STRIPE_SECRET_KEY?.trim();
    if (v) return v;
  }
  return "";
}

async function resolveOrCreateProduct(stripe, plan) {
  try {
    const found = await stripe.products.search({
      query: `metadata['esi_product']:'${plan.key}' AND active:'true'`,
      limit: 1,
    });
    if (found.data[0]) return found.data[0];
  } catch {
    // search unavailable
  }
  const listed = await stripe.products.list({ limit: 100, active: true });
  const existing = listed.data.find((p) => p.metadata?.esi_product === plan.key);
  if (existing) return existing;
  return stripe.products.create({
    name: plan.name,
    description: plan.description,
    metadata: { esi_product: plan.key },
  });
}

async function resolveOrCreatePrice(stripe, productId, plan) {
  const prices = await stripe.prices.list({ product: productId, active: true, limit: 20 });
  const match = prices.data.find(
    (p) =>
      p.currency === "usd" &&
      p.unit_amount === plan.cents &&
      p.recurring?.interval === "month" &&
      p.metadata?.flat === "1"
  );
  if (match) return match;
  return stripe.prices.create({
    product: productId,
    currency: "usd",
    unit_amount: plan.cents,
    recurring: { interval: "month" },
    tax_behavior: "inclusive",
    metadata: { esi_product: plan.key, role: "list_price", flat: "1" },
  });
}

function upsertEnvLines(filePath, lines) {
  let existing = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
  if (existing && !existing.endsWith("\n")) existing += "\n";
  for (const line of lines) {
    const key = line.split("=")[0];
    const re = new RegExp(`^${key}=.*$`, "m");
    if (re.test(existing)) {
      existing = existing.replace(re, line);
    } else {
      existing += `${line}\n`;
    }
  }
  // Individual flat: clear buffer for local checkout tests
  if (/^ESI_PRICE_BUFFER_PERCENT=/m.test(existing)) {
    existing = existing.replace(/^ESI_PRICE_BUFFER_PERCENT=.*$/m, "ESI_PRICE_BUFFER_PERCENT=");
  } else {
    existing += "ESI_PRICE_BUFFER_PERCENT=\n";
  }
  fs.writeFileSync(filePath, existing, { mode: 0o600 });
}

async function main() {
  const writeEnv = process.argv.includes("--write-env");
  const secret = resolveSecret();
  if (!secret) {
    console.error("Missing STRIPE_SECRET_KEY (env or .env.main.local / .env.local)");
    process.exit(1);
  }
  const mode = secret.startsWith("sk_live")
    ? "live"
    : secret.startsWith("sk_test")
      ? "test"
      : "unknown";
  console.log(`Stripe mode: ${mode}`);

  const stripe = new Stripe(secret, { apiVersion: "2025-02-24.acacia" });
  const lines = [];

  for (const plan of PLANS) {
    const product = await resolveOrCreateProduct(stripe, plan);
    const price = await resolveOrCreatePrice(stripe, product.id, plan);
    console.log(
      `${plan.name}: product=${product.id} price=${price.id} ($${(plan.cents / 100).toFixed(2)}/mo)`
    );
    lines.push(`${plan.env}=${price.id}`);
  }

  console.log("\n# Env lines:");
  console.log("ESI_PRICE_BUFFER_PERCENT=");
  for (const line of lines) console.log(line);

  if (writeEnv) {
    const envPath = path.join(ROOT, ".env.local");
    upsertEnvLines(envPath, lines);
    console.log(`\nUpdated ${envPath} with price IDs (buffer cleared).`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
