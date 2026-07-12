/**
 * Clear growth inbox + calendar for a real launch, keeping only James Musasizi.
 *
 * Keeps:
 *   - james_musasizi@gsd.harvard.edu beta application
 *   - his confirmed kickoff booking (Mon Jul 13, 2026 7:00 PM ET)
 *
 * Removes / cancels everyone else in:
 *   - beta_code_requests
 *   - head_lead_applications
 *   - beta_warm_joins
 *   - sales_inquiries
 *   - careers_applications
 *   - active beta_intro_bookings
 *   - smoke head_beta_leads (+ their invite codes)
 *
 * Resets James to a fresh pending state so admin can:
 *   - Resend thank-you + Zoom
 *   - Send agreement → accept → beta invite (or resend_invite after accept)
 *
 * Usage:
 *   node scripts/reset-inbox-keep-james.mjs --dry-run
 *   node scripts/reset-inbox-keep-james.mjs
 *   node scripts/reset-inbox-keep-james.mjs --resend
 *
 * Env:
 *   SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   Optional for --resend: ESI_RESEND_API_KEY, ESI_EMAIL_FROM
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dryRun = process.argv.includes("--dry-run");
const doResend = process.argv.includes("--resend");

const KEEP_EMAIL = "james_musasizi@gsd.harvard.edu";
/** Mon Jul 13, 2026 7:00 PM America/New_York = 2026-07-13T23:00:00.000Z (EDT) */
const JAMES_KICKOFF_START_UTC = "2026-07-13T23:00:00.000Z";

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
loadEnvFile(path.join(root, ".env.prod.pull.local"));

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

function normEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function isKeep(email) {
  return normEmail(email) === KEEP_EMAIL;
}

function isSmokeEmail(email) {
  const e = normEmail(email);
  return e.endsWith("@example.com") && e.includes("smoke");
}

function isSmokeName(name) {
  return /\bsmoke\b/i.test(String(name || "").trim());
}

function nearKickoff(iso) {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  const target = new Date(JAMES_KICKOFF_START_UTC).getTime();
  return Number.isFinite(t) && Math.abs(t - target) < 5 * 60 * 1000;
}

async function listAll(table, select = "*") {
  const { data, error } = await sb.from(table).select(select);
  if (error) {
    if (/relation|does not exist|Could not find/i.test(error.message)) {
      console.log(`  (skip ${table}: ${error.message})`);
      return [];
    }
    throw new Error(`${table}: ${error.message}`);
  }
  return data || [];
}

async function deleteByIds(table, ids) {
  if (!ids.length) return;
  if (dryRun) return;
  const { error } = await sb.from(table).delete().in("id", ids);
  if (error) throw new Error(`delete ${table}: ${error.message}`);
}

async function cancelBookings(ids) {
  if (!ids.length) return;
  if (dryRun) return;
  let { error } = await sb
    .from("beta_intro_bookings")
    .update({ status: "cancelled", hold_expires_at: null })
    .in("id", ids);
  if (error && /hold_expires_at/i.test(error.message)) {
    ({ error } = await sb
      .from("beta_intro_bookings")
      .update({ status: "cancelled" })
      .in("id", ids));
  }
  if (error) throw new Error(`cancel bookings: ${error.message}`);
}

console.log(
  `Inbox reset keep ${KEEP_EMAIL}${dryRun ? " (dry-run)" : ""}${doResend ? " +resend" : ""}`,
);
console.log(`Project: ${url.replace(/^https:\/\//, "").split(".")[0]}…`);

const summary = {
  beta_code_requests_deleted: 0,
  head_lead_applications_deleted: 0,
  beta_warm_joins_deleted: 0,
  sales_inquiries_deleted: 0,
  careers_applications_deleted: 0,
  bookings_cancelled: 0,
  james_booking_kept: null,
  james_reset: false,
  smoke_leads_deleted: 0,
  smoke_invite_codes_deleted: 0,
};

// --- 1) Bookings: cancel all active except James kickoff ---
const bookings = await listAll(
  "beta_intro_bookings",
  "id, applicant_email, starts_at, ends_at, status, booking_kind",
);
const active = bookings.filter((b) =>
  ["confirmed", "hold"].includes(String(b.status)),
);
const keepBooking = active.find(
  (b) => isKeep(b.applicant_email) && nearKickoff(b.starts_at),
);
const keepBookingFallback = active.find((b) => isKeep(b.applicant_email));
const jamesBooking = keepBooking || keepBookingFallback || null;
summary.james_booking_kept = jamesBooking
  ? {
      id: jamesBooking.id,
      starts_at: jamesBooking.starts_at,
      status: jamesBooking.status,
    }
  : null;

const cancelIds = active
  .filter((b) => !jamesBooking || b.id !== jamesBooking.id)
  .map((b) => b.id);
summary.bookings_cancelled = cancelIds.length;
console.log(`\nActive bookings: ${active.length}`);
for (const b of active) {
  const mark =
    jamesBooking && b.id === jamesBooking.id ? "KEEP" : "CANCEL";
  console.log(
    `  [${mark}] ${b.status} ${b.booking_kind} ${b.starts_at} · ${b.applicant_email}`,
  );
}
await cancelBookings(cancelIds);

// --- 2) Beta code requests: delete all except James, then reset James ---
const betaReqs = await listAll(
  "beta_code_requests",
  "id, email, name, status, intro_booking_id, intro_call_booked_at, invite_code_id",
);
const betaDelete = betaReqs.filter((r) => !isKeep(r.email));
const jamesRows = betaReqs.filter((r) => isKeep(r.email));
summary.beta_code_requests_deleted = betaDelete.length;
console.log(`\nbeta_code_requests: keep ${jamesRows.length}, delete ${betaDelete.length}`);
for (const r of betaDelete.slice(0, 40)) {
  console.log(`  - DEL ${r.status} ${r.email} · ${r.name || ""}`);
}
if (betaDelete.length > 40) console.log(`  … +${betaDelete.length - 40} more`);

// Detach invite codes before delete so we don't cascade-break pool rows oddly
if (!dryRun && betaDelete.length) {
  await sb
    .from("beta_code_requests")
    .update({ invite_code_id: null })
    .in(
      "id",
      betaDelete.map((r) => r.id),
    );
}
await deleteByIds(
  "beta_code_requests",
  betaDelete.map((r) => r.id),
);

if (!jamesRows.length) {
  console.warn(
    `\nWARNING: no beta_code_requests row for ${KEEP_EMAIL}. Nothing to reset.`,
  );
} else {
  const james = jamesRows[0];
  if (jamesRows.length > 1) {
    console.warn(
      `WARNING: ${jamesRows.length} rows for James — resetting the newest and deleting extras`,
    );
    const sorted = [...jamesRows].sort((a, b) =>
      String(b.id).localeCompare(String(a.id)),
    );
    const keep = sorted[0];
    const extras = sorted.slice(1);
    await deleteByIds(
      "beta_code_requests",
      extras.map((r) => r.id),
    );
    jamesRows.length = 0;
    jamesRows.push(keep);
  }

  const patch = {
    status: "pending",
    invite_code_id: null,
    processed_at: null,
    processed_by: null,
    email_sent_at: null,
    rejection_reason: null,
    future_category: null,
    rejection_email_sent_at: null,
    agreement_sign_token: null,
    agreement_email_sent_at: null,
    agreement_signed_at: null,
    zoom_invite_sent_at: null,
    program_starts_at: null,
    program_ends_at: null,
    discontinued_at: null,
    discontinued_by: null,
    discontinued_reason: null,
    continued_at: null,
    admin_notes: dryRun
      ? james.admin_notes
      : "Reset for launch — ready to resend thank-you / Zoom / agreement / invite",
  };

  if (jamesBooking) {
    patch.intro_booking_id = jamesBooking.id;
    patch.intro_call_booked_at = jamesBooking.starts_at;
  }

  console.log(`\nReset James ${james.email} (${james.id}) → pending`);
  console.log(
    `  kickoff: ${patch.intro_call_booked_at || james.intro_call_booked_at || "(none)"}`,
  );
  if (!dryRun) {
    const { error } = await sb
      .from("beta_code_requests")
      .update(patch)
      .eq("id", james.id);
    if (error) {
      // Older DBs may lack some columns — retry with a minimal patch
      console.warn(`  full reset failed (${error.message}); trying minimal patch`);
      const minimal = {
        status: "pending",
        invite_code_id: null,
        processed_at: null,
        processed_by: null,
        email_sent_at: null,
        rejection_reason: null,
        rejection_email_sent_at: null,
      };
      if (jamesBooking) {
        minimal.intro_booking_id = jamesBooking.id;
        minimal.intro_call_booked_at = jamesBooking.starts_at;
      }
      const { error: err2 } = await sb
        .from("beta_code_requests")
        .update(minimal)
        .eq("id", james.id);
      if (err2) throw new Error(`reset James: ${err2.message}`);
    }
  }
  summary.james_reset = true;
}

// --- 3) Head lead applications ---
const headApps = await listAll(
  "head_lead_applications",
  "id, email, name, status",
);
const headDelete = headApps.filter((a) => !isKeep(a.email));
summary.head_lead_applications_deleted = headDelete.length;
console.log(`\nhead_lead_applications: delete ${headDelete.length}`);
await deleteByIds(
  "head_lead_applications",
  headDelete.map((a) => a.id),
);

// --- 4) Warm joins ---
const warms = await listAll("beta_warm_joins", "id, email, name");
const warmDelete = warms.filter((w) => !isKeep(w.email));
summary.beta_warm_joins_deleted = warmDelete.length;
console.log(`\nbeta_warm_joins: delete ${warmDelete.length}`);
await deleteByIds(
  "beta_warm_joins",
  warmDelete.map((w) => w.id),
);

// --- 5) Sales inquiries ---
const sales = await listAll("sales_inquiries", "id, email, name, status");
const salesDelete = sales.filter((s) => !isKeep(s.email));
summary.sales_inquiries_deleted = salesDelete.length;
console.log(`\nsales_inquiries: delete ${salesDelete.length}`);
await deleteByIds(
  "sales_inquiries",
  salesDelete.map((s) => s.id),
);

// --- 6) Careers ---
const careers = await listAll(
  "careers_applications",
  "id, email, name, status, interview_booking_id",
);
const careersDelete = careers.filter((c) => !isKeep(c.email));
summary.careers_applications_deleted = careersDelete.length;
console.log(`\ncareers_applications: delete ${careersDelete.length}`);
if (!dryRun && careersDelete.length) {
  await sb
    .from("careers_applications")
    .update({ interview_booking_id: null })
    .in(
      "id",
      careersDelete.map((c) => c.id),
    );
}
await deleteByIds(
  "careers_applications",
  careersDelete.map((c) => c.id),
);

// --- 7) Smoke head leads + their invite codes ---
const leads = await listAll(
  "head_beta_leads",
  "id, email, display_name, cohort_id",
);
const smokeLeads = leads.filter(
  (l) => isSmokeEmail(l.email) || isSmokeName(l.display_name),
);
summary.smoke_leads_deleted = smokeLeads.length;
console.log(`\nSmoke head_beta_leads: ${smokeLeads.length}`);
const leadIds = smokeLeads.map((l) => l.id);
const cohorts = [
  ...new Set(smokeLeads.map((l) => l.cohort_id).filter(Boolean)),
];

if (!dryRun && leadIds.length) {
  await sb
    .from("head_lead_applications")
    .update({
      head_beta_lead_id: null,
      personal_invite_code_id: null,
    })
    .in("head_beta_lead_id", leadIds);
}

for (const cohortId of cohorts) {
  const { data: codes, error } = await sb
    .from("invite_codes")
    .select("id")
    .eq("cohort_id", cohortId);
  if (error) {
    console.error(`  list codes ${cohortId}: ${error.message}`);
    continue;
  }
  const ids = (codes || []).map((c) => c.id);
  summary.smoke_invite_codes_deleted += ids.length;
  if (!dryRun && ids.length) {
    await sb.from("user_subscriptions").update({ invite_code_id: null }).in("invite_code_id", ids);
    const { error: delCodes } = await sb.from("invite_codes").delete().in("id", ids);
    if (delCodes) console.error(`  delete codes ${cohortId}: ${delCodes.message}`);
  }
}

if (!dryRun && leadIds.length) {
  const { error } = await sb.from("head_beta_leads").delete().in("id", leadIds);
  if (error) throw new Error(`delete smoke leads: ${error.message}`);
}

// --- 8) Optional: resend thank-you + Zoom via public admin helper path ---
if (doResend && !dryRun && jamesRows[0] && jamesBooking) {
  console.log("\n--resend requested: use admin UI 'Resend thank-you + Zoom' or");
  console.log(
    "  POST /api/admin/beta-requests/:id { action: 'resend_onboarding' }",
  );
  console.log(
    `  james request id: ${jamesRows[0].id}`,
  );
  console.log(
    "  (script does not call Resend directly — keeps email send path identical to admin.)",
  );
}

console.log("\n==== RESET SUMMARY ====");
console.log(JSON.stringify(summary, null, 2));
if (dryRun) console.log("Dry-run only — no rows changed.");
else {
  console.log("Done. Inbox should show only James (pending).");
  console.log(
    "Next: open /admin/application → Resend thank-you + Zoom → later Send agreement → Accept for beta invite.",
  );
}
