#!/usr/bin/env node
/**
 * Mark OOO models granted + activate complimentary seat for a temp engineer.
 * Usage: node scripts/grant-temp-engineer-ooo-once.mjs --email=asare.joachim@gmail.com
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");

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

function arg(name, fallback = "") {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}

const email = (arg("email") || "asare.joachim@gmail.com").trim().toLowerCase();
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!url || !key) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const admin = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const now = new Date().toISOString();
const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

const { data: row, error: findErr } = await admin
  .from("temporary_engineer_access")
  .select("*")
  .eq("email", email)
  .in("status", ["invited", "active"])
  .order("created_at", { ascending: false })
  .limit(1)
  .maybeSingle();

if (findErr || !row) {
  console.error("No open temp engineer invite for", email, findErr?.message);
  process.exit(1);
}

const { error: markErr } = await admin
  .from("temporary_engineer_access")
  .update({ ooo_models_granted_at: now, updated_at: now })
  .eq("id", row.id);

if (markErr) {
  console.error("Mark OOO failed:", markErr.message);
  process.exit(1);
}
console.log("Marked ooo_models_granted_at for", email, "id=", row.id);

let userId = row.user_id || null;
if (!userId) {
  const authAdmin = admin.auth.admin;
  if (typeof authAdmin.getUserByEmail === "function") {
    const { data, error } = await authAdmin.getUserByEmail(email);
    if (!error && data?.user?.id) userId = data.user.id;
  }
}

if (!userId) {
  console.log(
    "No auth user yet. OOO checklist is marked; seat unlocks after they sign in once (and deploy ships).",
  );
  process.exit(0);
}

const { error: seatErr } = await admin.from("user_subscriptions").upsert(
  {
    user_id: userId,
    status: "active",
    current_period_end: row.access_end_at || periodEnd,
    stripe_customer_id: null,
    stripe_subscription_id: null,
    canceled_at: null,
    product: "temp_engineer",
    updated_at: now,
  },
  { onConflict: "user_id" },
);

if (seatErr) {
  console.error("Seat upsert failed:", seatErr.message);
  process.exit(1);
}

await admin
  .from("temporary_engineer_access")
  .update({ user_id: userId, updated_at: now })
  .eq("id", row.id);

console.log("OOO seat active for", email, "user_id=", userId);
console.log("period_end=", row.access_end_at || periodEnd);
console.log("They can use /echo after signing in (no Admin OS).");
