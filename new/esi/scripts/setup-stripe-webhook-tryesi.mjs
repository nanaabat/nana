#!/usr/bin/env node
/**
 * Create or update Stripe webhook for tryesi.com (and optional p4x2q8 preview).
 * Reads STRIPE_SECRET_KEY from .env.main.local, writes whsec to file + GitHub secret.
 *
 * Usage:
 *   node scripts/setup-stripe-webhook-tryesi.mjs
 *   node scripts/setup-stripe-webhook-tryesi.mjs --push-github
 *   node scripts/setup-stripe-webhook-tryesi.mjs --push-vercel
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const REPO = "nanaabat/nana";

const WEBHOOK_URL = "https://tryesi.com/api/billing/webhooks/stripe";
const PREVIEW_URL = "https://p4x2q8.tryesi.com/api/billing/webhooks/stripe";

const EVENTS = [
  "checkout.session.completed",
  "invoice.paid",
  "invoice.payment_failed",
  "payment_intent.succeeded",
  "customer.subscription.updated",
  "customer.subscription.deleted",
];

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

function parseArgs(argv) {
  return {
    pushGithub: argv.includes("--push-github"),
    pushVercel: argv.includes("--push-vercel"),
    includePreview: !argv.includes("--production-only"),
  };
}

async function stripeRequest(secretKey, method, pathSuffix, body) {
  const res = await fetch(`https://api.stripe.com/v1${pathSuffix}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body ? new URLSearchParams(body).toString() : undefined,
  });
  const json = await res.json();
  if (json.error) {
    throw new Error(json.error.message || "Stripe API error");
  }
  return json;
}

function upsertEnvLocal(env, key, value) {
  const file = path.join(ROOT, ".env.main.local");
  let text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const line = `${key}=${value}`;
  const re = new RegExp(`^${key}=.*$`, "m");
  if (re.test(text)) {
    text = text.replace(re, line);
  } else {
    text = `${text.trimEnd()}\n${line}\n`;
  }
  fs.writeFileSync(file, text, "utf8");
  env[key] = value;
}

function ghSecretSet(name, value) {
  const r = spawnSync("gh", ["secret", "set", name, "--repo", REPO, "--body", value], {
    stdio: "pipe",
    encoding: "utf8",
  });
  if (r.status !== 0) {
    throw new Error(`gh secret set ${name}: ${(r.stderr || r.stdout || "").trim()}`);
  }
}

function loadVercelCliToken() {
  const file = process.env.APPDATA
    ? path.join(process.env.APPDATA, "com.vercel.cli", "Data", "auth.json")
    : null;
  if (!file || !fs.existsSync(file)) return "";
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")).token?.trim() || "";
  } catch {
    return "";
  }
}

async function vercelEnvSet(key, value) {
  const token = process.env.VERCEL_TOKEN?.trim() || loadVercelCliToken();
  if (!token) throw new Error("VERCEL_TOKEN missing run vercel login or export token");
  const projectId = "prj_eWXtN2hOwFaUVrYoolnLVV5mVgrH";
  const teamId = "team_tuwiI3FZgON41XFoY7iJMLhy8";

  const list = await fetch(
    `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${teamId}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!list.ok) throw new Error(`vercel list env: ${list.status}`);
  const envs = (await list.json()).envs ?? [];
  for (const row of envs.filter((e) => e.key === key)) {
    await fetch(
      `https://api.vercel.com/v9/projects/${projectId}/env/${row.id}?teamId=${teamId}`,
      { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
    );
  }

  const res = await fetch(
    `https://api.vercel.com/v10/projects/${projectId}/env?teamId=${teamId}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        key,
        value,
        type: "encrypted",
        target: ["production", "preview"],
      }),
    },
  );
  if (!res.ok) throw new Error(`vercel upsert ${key}: ${res.status} ${await res.text()}`);
}

async function ensureWebhook(secretKey, url) {
  const listed = await stripeRequest(secretKey, "GET", "/webhook_endpoints?limit=100");
  const existing = (listed.data ?? []).find((e) => e.url === url && e.status !== "disabled");
  if (existing) {
    console.log(`OK: webhook exists ${existing.id} → ${url}`);
    return existing;
  }

  const body = { url };
  EVENTS.forEach((evt, i) => {
    body[`enabled_events[${i}]`] = evt;
  });

  const created = await stripeRequest(secretKey, "POST", "/webhook_endpoints", body);
  console.log(`Created webhook ${created.id} → ${url}`);
  if (!created.secret) {
    throw new Error("Create response missing secret delete endpoint and re-run");
  }
  created._signingSecret = created.secret;
  return created;
}

async function getSigningSecret(secretKey, endpoint) {
  if (endpoint._signingSecret) return endpoint._signingSecret;
  const detail = await stripeRequest(secretKey, "GET", `/webhook_endpoints/${endpoint.id}`);
  const secret = detail.secret;
  if (!secret) {
    throw new Error(
      "Stripe did not return signing secret delete endpoint in Dashboard and re-run this script",
    );
  }
  return secret;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = loadEnvFile(".env.main.local");
  const secretKey = env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    console.error("STRIPE_SECRET_KEY missing in .env.main.local");
    process.exit(1);
  }

  console.log(`Stripe mode: ${secretKey.startsWith("sk_live") ? "live" : "test"}`);
  console.log(`Primary webhook: ${WEBHOOK_URL}\n`);

  const primary = await ensureWebhook(secretKey, WEBHOOK_URL);
  if (args.includePreview) {
    console.log("Note: one webhook on tryesi.com covers p4x2q8 checkouts (same Stripe account).");
  }

  const whsec = await getSigningSecret(secretKey, primary);
  upsertEnvLocal(env, "STRIPE_WEBHOOK_SECRET", whsec);
  console.log(`Updated .env.main.local STRIPE_WEBHOOK_SECRET (${whsec.slice(0, 12)}...)`);

  if (args.pushGithub) {
    ghSecretSet("ESI_MAIN_STRIPE_WEBHOOK_SECRET", whsec);
    console.log("Set GitHub secret ESI_MAIN_STRIPE_WEBHOOK_SECRET");
  }

  if (args.pushVercel) {
    await vercelEnvSet("STRIPE_WEBHOOK_SECRET", whsec);
    console.log("Synced STRIPE_WEBHOOK_SECRET to Vercel esi-main");
  }

  console.log("\nDone. Webhook events:", EVENTS.join(", "));
  console.log("Test: Stripe Dashboard → Webhooks → Send test event → checkout.session.completed");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
