#!/usr/bin/env node
/**
 * Repair user_subscriptions from Stripe (after AWS RDS restore / migration).
 * Hits the web host Admin API (writes that host's AWS DB). Not Supabase Cloud.
 *
 * Usage:
 *   node scripts/reconcile-stripe-subscriptions.mjs --email user@example.com
 *   node scripts/reconcile-stripe-subscriptions.mjs --all --limit 200
 *
 * Requires STRIPE_SECRET_KEY + SUPABASE_SERVICE_ROLE_KEY in env or .env.local.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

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

const env = {
  ...loadEnvFile(".env"),
  ...loadEnvFile(".env.local"),
  ...process.env,
};

for (const [k, v] of Object.entries(env)) {
  if (v != null && process.env[k] == null) process.env[k] = v;
}

function arg(name) {
  const i = process.argv.indexOf(name);
  if (i < 0) return null;
  return process.argv[i + 1] ?? "true";
}

const email = arg("--email");
const userId = arg("--user_id");
const all = process.argv.includes("--all");
const limit = Number(arg("--limit") || "500");

async function main() {
  const base = (env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const adminCookie = env.ESI_ADMIN_RECONCILE_COOKIE?.trim();
  if (!adminCookie) {
    console.error(
      "Set ESI_ADMIN_RECONCILE_COOKIE to a signed-in admin session cookie, or call POST /api/admin/billing/reconcile from Admin."
    );
    process.exit(1);
  }

  const body = all
    ? { all: true, limit }
    : userId
      ? { user_id: userId }
      : email
        ? { email }
        : null;

  if (!body) {
    console.error("Usage: --email x | --user_id uuid | --all [--limit N]");
    process.exit(1);
  }

  const res = await fetch(`${base}/api/admin/billing/reconcile`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: adminCookie,
    },
    body: JSON.stringify(body),
  });

  const json = await res.json().catch(() => ({}));
  console.log(JSON.stringify(json, null, 2));
  if (!res.ok) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
