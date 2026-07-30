/**
 * Cancel careers / intro smoke bookings so calendar slots reopen.
 *
 * Targets only obvious smoke identities:
 *   - applicant_email matching *smoke*@example.com
 *   - careers_applications name/email containing "smoke" + @example.com
 *
 * Does NOT delete real applicants. Cancels bookings (status → cancelled) and
 * clears careers_applications.interview_booking_id for those smoke apps.
 *
 * Usage:
 *   node scripts/cleanup-careers-smoke-bookings.mjs --dry-run
 *   node scripts/cleanup-careers-smoke-bookings.mjs
 *
 * Env (any one source):
 *   SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 *   or NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
 *   or loaded from .env.local / .env.main.local in this directory
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dryRun = process.argv.includes("--dry-run");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const i = line.indexOf("=");
    const key = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = v;
  }
}

loadEnvFile(path.join(root, ".env.main.local"));
loadEnvFile(path.join(root, ".env.local"));

const url = (
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  ""
).replace(/\/$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!url || !serviceKey) {
  console.error(
    "Need SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY",
  );
  process.exit(1);
}

const sb = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function isSmokeEmail(email) {
  const e = String(email || "").toLowerCase();
  return e.endsWith("@example.com") && e.includes("smoke");
}

function isSmokeName(name) {
  return /\bsmoke\b/i.test(String(name || "").trim());
}

console.log(`Careers smoke booking cleanup${dryRun ? " (dry-run)" : ""}`);
console.log(`Project: ${url.replace(/^https:\/\//, "").split(".")[0]}…`);

const { data: bookings, error: bookErr } = await sb
  .from("beta_intro_bookings")
  .select("id, applicant_email, starts_at, ends_at, status, booking_kind")
  .in("status", ["confirmed", "hold"])
  .order("starts_at", { ascending: true });

if (bookErr) {
  console.error("list bookings", bookErr.message);
  process.exit(1);
}

const smokeBookings = (bookings || []).filter((b) => isSmokeEmail(b.applicant_email));
console.log(`Active smoke bookings: ${smokeBookings.length}`);
for (const b of smokeBookings) {
  console.log(
    `  - ${b.booking_kind} ${b.status} ${b.starts_at} → ${b.ends_at} · ${b.applicant_email}`,
  );
}

if (!dryRun && smokeBookings.length) {
  const ids = smokeBookings.map((b) => b.id);
  const { error } = await sb
    .from("beta_intro_bookings")
    .update({ status: "cancelled", hold_expires_at: null })
    .in("id", ids);
  if (error) {
    // Pre-migration fallback without hold_expires_at
    const retry = await sb
      .from("beta_intro_bookings")
      .update({ status: "cancelled" })
      .in("id", ids);
    if (retry.error) {
      console.error("cancel bookings", retry.error.message);
      process.exit(1);
    }
  }
  console.log(`Cancelled ${ids.length} booking(s).`);
}

const { data: apps, error: appErr } = await sb
  .from("careers_applications")
  .select("id, name, email, status, interview_booking_id, pipeline_stage");

if (appErr) {
  if (/careers_applications|relation|does not exist/i.test(appErr.message)) {
    console.log("careers_applications table missing — skipped app cleanup.");
  } else {
    console.error("list careers apps", appErr.message);
    process.exit(1);
  }
} else {
  const smokeApps = (apps || []).filter(
    (a) => isSmokeEmail(a.email) || (isSmokeName(a.name) && String(a.email || "").endsWith("@example.com")),
  );
  console.log(`Smoke careers applications: ${smokeApps.length}`);
  for (const a of smokeApps) {
    console.log(`  - ${a.status}/${a.pipeline_stage} · ${a.name} · ${a.email}`);
  }

  if (!dryRun && smokeApps.length) {
    const ids = smokeApps.map((a) => a.id);
    const { error } = await sb
      .from("careers_applications")
      .update({
        interview_booking_id: null,
        status: "declined",
        pipeline_stage: "rejected",
      })
      .in("id", ids);
    if (error) {
      console.error("update careers apps", error.message);
      process.exit(1);
    }
    console.log(`Cleared booking link + declined ${ids.length} smoke application(s).`);
  }
}

const { data: openSlotsSample } = await sb
  .from("beta_intro_bookings")
  .select("id")
  .in("status", ["confirmed", "hold"])
  .gte("starts_at", new Date().toISOString());

console.log("\n==== DONE ====");
console.log(
  dryRun
    ? "Dry-run only — nothing changed."
    : `Smoke bookings cancelled. Remaining active future bookings: ${(openSlotsSample || []).length}`,
);
console.log("Refresh Admin → Calendar and Careers slot picker to see freed times.");
