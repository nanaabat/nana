#!/usr/bin/env node
/**
 * Split esi-main Stripe env:
 *   production → live keys (tryesi.com)
 *   preview    → test keys (p4x2q8.tryesi.com admin-beta)
 *
 * Usage: node scripts/split-stripe-preview-test.mjs
 */
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

function loadEnv(file) {
  const out = {};
  const full = path.join(ROOT, file);
  if (!existsSync(full)) return out;
  for (const line of readFileSync(full, "utf8").split(/\r?\n/)) {
    const prev = line.match(/^# previous test ([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (prev) {
      out[`PREV_${prev[1]}`] = prev[2].trim();
      continue;
    }
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    out[m[1]] = v;
  }
  return out;
}

function vercelUpsert(key, value, environment) {
  const args = ["vercel", "env", "add", key, environment, "--force", "--yes"];
  if (!key.startsWith("NEXT_PUBLIC_")) args.push("--sensitive");
  const r = spawnSync("npx", args, {
    cwd: ROOT,
    input: value,
    encoding: "utf8",
    shell: true,
  });
  if (r.status !== 0) {
    throw new Error(
      `vercel ${key} ${environment}: ${(r.stderr || r.stdout || "").trim()}`
    );
  }
  console.log(`vercel OK ${key} → ${environment}`);
}

async function main() {
  const main = loadEnv(".env.main.local");
  const test = loadEnv(".env.test.local");

  const live = {
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: main.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    STRIPE_SECRET_KEY: main.STRIPE_SECRET_KEY,
    STRIPE_PRICE_BETA_MONTHLY: main.STRIPE_PRICE_BETA_MONTHLY,
    STRIPE_WEBHOOK_SECRET: main.STRIPE_WEBHOOK_SECRET,
  };

  const sandbox = {
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
      test.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ||
      main.PREV_NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    STRIPE_SECRET_KEY: test.STRIPE_SECRET_KEY || main.PREV_STRIPE_SECRET_KEY,
    STRIPE_PRICE_BETA_MONTHLY:
      test.STRIPE_PRICE_BETA_MONTHLY || main.PREV_STRIPE_PRICE_BETA_MONTHLY,
    STRIPE_WEBHOOK_SECRET: test.STRIPE_WEBHOOK_SECRET,
  };

  if (!live.STRIPE_SECRET_KEY?.startsWith("sk_live_")) {
    throw new Error("main STRIPE_SECRET_KEY is not live");
  }
  if (!sandbox.STRIPE_SECRET_KEY?.startsWith("sk_test_")) {
    throw new Error("sandbox STRIPE_SECRET_KEY missing/not test");
  }
  if (!sandbox.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith("pk_test_")) {
    throw new Error("sandbox publishable key missing/not test");
  }
  if (!sandbox.STRIPE_PRICE_BETA_MONTHLY?.startsWith("price_")) {
    throw new Error("sandbox price id missing");
  }

  const Stripe = (await import("stripe")).default;
  const stripeTest = new Stripe(sandbox.STRIPE_SECRET_KEY, {
    apiVersion: "2025-02-24.acacia",
  });
  const betaUrl = "https://p4x2q8.tryesi.com/api/billing/webhooks/stripe";
  const events = [
    "checkout.session.completed",
    "invoice.paid",
    "invoice.payment_failed",
    "customer.subscription.updated",
    "customer.subscription.deleted",
  ];

  const listed = await stripeTest.webhookEndpoints.list({ limit: 100 });
  for (const e of listed.data) {
    if (e.url === betaUrl) {
      await stripeTest.webhookEndpoints.del(e.id);
      console.log("deleted old test webhook", e.id);
    }
  }
  const wh = await stripeTest.webhookEndpoints.create({
    url: betaUrl,
    enabled_events: events,
  });
  if (!wh.secret) throw new Error("Stripe did not return test webhook secret");
  sandbox.STRIPE_WEBHOOK_SECRET = wh.secret;
  console.log("test webhook", wh.id, "→", betaUrl);

  // Persist preview webhook secret for local reference (does not change live main keys)
  const notePath = path.join(ROOT, ".env.main.preview-stripe.local");
  writeFileSync(
    notePath,
    [
      "# esi-main Preview (admin-beta p4x2q8) TEST Stripe",
      `# Generated ${new Date().toISOString()}`,
      `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${sandbox.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY}`,
      `STRIPE_SECRET_KEY=${sandbox.STRIPE_SECRET_KEY}`,
      `STRIPE_PRICE_BETA_MONTHLY=${sandbox.STRIPE_PRICE_BETA_MONTHLY}`,
      `STRIPE_WEBHOOK_SECRET=${sandbox.STRIPE_WEBHOOK_SECRET}`,
      "",
    ].join("\n"),
    "utf8"
  );
  console.log("wrote", notePath);

  const keys = [
    "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
    "STRIPE_SECRET_KEY",
    "STRIPE_PRICE_BETA_MONTHLY",
    "STRIPE_WEBHOOK_SECRET",
  ];

  for (const key of keys) {
    vercelUpsert(key, live[key], "production");
  }
  for (const key of keys) {
    vercelUpsert(key, sandbox[key], "preview");
  }

  console.log("\nDone.");
  console.log("  production (tryesi.com): LIVE");
  console.log("  preview (p4x2q8.tryesi.com): TEST");
  console.log("Redeploy a preview deployment so p4x2q8 picks up test keys.");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
