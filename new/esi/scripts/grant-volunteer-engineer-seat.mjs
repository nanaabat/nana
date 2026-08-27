#!/usr/bin/env node
/**
 * Grant a volunteer engineer complimentary Pro Beta seat (product=volunteer_engineer).
 * Does NOT add Admin / Operations access.
 *
 * Usage (against the host whose NEXT_PUBLIC_SUPABASE_URL / service role you load):
 *   node scripts/grant-volunteer-engineer-seat.mjs --email=dev@example.com
 *   node scripts/grant-volunteer-engineer-seat.mjs --email=a@x.com --email=b@y.com --days=365
 *
 * For both AWS DBs (esi-test + prod), run once per env file / host keys, or use
 * scripts/apply-aws-volunteer-engineer-grants.mjs (SSM + SQL).
 *
 * See docs/PEOPLE_AND_BETA_OPS.md (Volunteer engineer) and secrets/volunteer-engineers/README.md.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

const PRODUCT = "volunteer_engineer";

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

loadEnvFile(path.join(ROOT, ".env.local"));
loadEnvFile(path.join(ROOT, ".env.main.local"));
loadEnvFile(path.join(ROOT, ".env.test.local"));

function argAll(name) {
  return process.argv
    .filter((a) => a.startsWith(`--${name}=`))
    .map((a) => a.slice(name.length + 3).trim().toLowerCase())
    .filter(Boolean);
}

function arg(name, fallback = "") {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}

const emails = argAll("email");
const days = Math.max(1, Number(arg("days", "365")) || 365);

if (emails.length === 0) {
  console.error("Pass at least one --email=...");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const periodEnd = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
const now = new Date().toISOString();

async function resolveUserId(email) {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (error) throw error;
  const hit = (data?.users ?? []).find(
    (u) => String(u.email || "").trim().toLowerCase() === email,
  );
  if (hit?.id) return hit.id;
  // paginate lightly
  for (let page = 2; page <= 20; page++) {
    const next = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (next.error) break;
    const users = next.data?.users ?? [];
    if (users.length === 0) break;
    const found = users.find(
      (u) => String(u.email || "").trim().toLowerCase() === email,
    );
    if (found?.id) return found.id;
  }
  return null;
}

let ok = 0;
let missing = 0;
for (const email of emails) {
  const userId = await resolveUserId(email);
  if (!userId) {
    console.warn("SKIP no auth user yet:", email);
    missing += 1;
    continue;
  }
  const { error } = await admin.from("user_subscriptions").upsert(
    {
      user_id: userId,
      status: "active",
      current_period_end: periodEnd,
      stripe_customer_id: null,
      stripe_subscription_id: null,
      invite_code_id: null,
      canceled_at: null,
      product: PRODUCT,
      updated_at: now,
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("FAIL", email, error.message);
    process.exitCode = 1;
    continue;
  }
  console.log("OK volunteer_engineer", email, userId, "until", periodEnd);
  ok += 1;
}

console.log(`Done. granted=${ok} unresolved=${missing} product=${PRODUCT}`);
console.log("They get Pro Beta caps only. Do not add them to ESI_ADMIN_EMAILS or /admin/access.");
