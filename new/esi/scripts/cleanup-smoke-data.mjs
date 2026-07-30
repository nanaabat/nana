/**
 * Remove Head Lead / booking smoke residue so suites can start clean.
 *
 * Targets only obvious smoke identities:
 *   - emails matching smoke*@example.com
 *   - display names starting with "Smoke "
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/cleanup-smoke-data.mjs
 *   node scripts/cleanup-smoke-data.mjs --dry-run
 */

import { createClient } from "@supabase/supabase-js";

const dryRun = process.argv.includes("--dry-run");
const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(
  /\/$/,
  "",
);
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!url || !serviceKey) {
  console.error("Need SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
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
  return /^smoke\b/i.test(String(name || "").trim());
}

const summary = {
  leads: 0,
  invite_codes: 0,
  applications: 0,
  bookings: 0,
  careers_applications: 0,
  payouts_cascade: true,
};

console.log(`Smoke data cleanup${dryRun ? " (dry-run)" : ""} against ${url}`);

const { data: leads, error: leadErr } = await sb
  .from("head_beta_leads")
  .select("id, email, display_name, cohort_id");
if (leadErr) {
  console.error("list leads", leadErr.message);
  process.exit(1);
}

const smokeLeads = (leads || []).filter(
  (l) => isSmokeEmail(l.email) || isSmokeName(l.display_name),
);
console.log(`Smoke leads: ${smokeLeads.length}`);
for (const lead of smokeLeads) {
  console.log(`  - ${lead.cohort_id} · ${lead.email} · ${lead.display_name}`);
}

const leadIds = smokeLeads.map((l) => l.id);
const cohorts = [...new Set(smokeLeads.map((l) => l.cohort_id).filter(Boolean))];

// Clear application FKs pointing at smoke leads / personal codes.
if (leadIds.length) {
  if (!dryRun) {
    const { error } = await sb
      .from("head_lead_applications")
      .update({
        head_beta_lead_id: null,
        personal_invite_code_id: null,
        status: "declined",
        admin_note: "Cleared by smoke cleanup",
      })
      .in("head_beta_lead_id", leadIds);
    if (error) console.error("clear application lead FKs", error.message);
  }
}

for (const cohortId of cohorts) {
  const { data: codes, error: codeErr } = await sb
    .from("invite_codes")
    .select("id")
    .eq("cohort_id", cohortId);
  if (codeErr) {
    console.error(`list codes ${cohortId}`, codeErr.message);
    continue;
  }
  const ids = (codes || []).map((c) => c.id);
  summary.invite_codes += ids.length;
  console.log(`  cohort ${cohortId}: ${ids.length} invite codes`);
  if (!dryRun && ids.length) {
    // Detach subscription refs if any smoke checkout happened.
    await sb.from("user_subscriptions").update({ invite_code_id: null }).in("invite_code_id", ids);
    const { error: delCodes } = await sb.from("invite_codes").delete().in("id", ids);
    if (delCodes) console.error(`delete codes ${cohortId}`, delCodes.message);
  }
}

if (!dryRun && leadIds.length) {
  const { error } = await sb.from("head_beta_leads").delete().in("id", leadIds);
  if (error) {
    console.error("delete leads", error.message);
    process.exit(1);
  }
}
summary.leads = smokeLeads.length;

const { data: apps, error: appErr } = await sb
  .from("head_lead_applications")
  .select("id, email, name, status");
if (appErr) {
  console.error("list applications", appErr.message);
  process.exit(1);
}
const smokeApps = (apps || []).filter((a) => isSmokeEmail(a.email) || isSmokeName(a.name));
summary.applications = smokeApps.length;
console.log(`Smoke applications: ${smokeApps.length}`);
if (!dryRun && smokeApps.length) {
  const { error } = await sb
    .from("head_lead_applications")
    .delete()
    .in(
      "id",
      smokeApps.map((a) => a.id),
    );
  if (error) console.error("delete applications", error.message);
}

const { data: bookings, error: bookErr } = await sb
  .from("beta_intro_bookings")
  .select("id, applicant_email, starts_at, status, booking_kind")
  .in("status", ["confirmed", "hold"]);
if (bookErr) {
  console.error("list bookings", bookErr.message);
  process.exit(1);
}
const smokeBookings = (bookings || []).filter((b) => isSmokeEmail(b.applicant_email));
summary.bookings = smokeBookings.length;
console.log(`Smoke bookings (active): ${smokeBookings.length}`);
for (const b of smokeBookings) {
  console.log(
    `  - ${b.booking_kind} ${b.status} ${b.starts_at} · ${b.applicant_email}`,
  );
}
if (!dryRun && smokeBookings.length) {
  const ids = smokeBookings.map((b) => b.id);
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
  if (error) console.error("cancel bookings", error.message);
  else console.log(`Cancelled ${ids.length} smoke booking(s).`);
}

const { data: careersApps, error: careersErr } = await sb
  .from("careers_applications")
  .select("id, name, email, status, interview_booking_id");
if (careersErr) {
  if (!/careers_applications|relation|does not exist/i.test(careersErr.message)) {
    console.error("list careers apps", careersErr.message);
  } else {
    console.log("careers_applications missing — skipped.");
  }
} else {
  const smokeCareers = (careersApps || []).filter(
    (a) =>
      isSmokeEmail(a.email) ||
      (isSmokeName(a.name) && String(a.email || "").toLowerCase().endsWith("@example.com")),
  );
  summary.careers_applications = smokeCareers.length;
  console.log(`Smoke careers applications: ${smokeCareers.length}`);
  if (!dryRun && smokeCareers.length) {
    const { error } = await sb
      .from("careers_applications")
      .update({
        interview_booking_id: null,
        status: "declined",
        pipeline_stage: "rejected",
      })
      .in(
        "id",
        smokeCareers.map((a) => a.id),
      );
    if (error) console.error("update careers apps", error.message);
    else console.log(`Declined + unlinked ${smokeCareers.length} careers smoke app(s).`);
  }
}

console.log("\n==== CLEANUP SUMMARY ====");
console.log(JSON.stringify(summary, null, 2));
if (dryRun) console.log("Dry-run only — no rows deleted.");
else console.log("Smoke residue cleared. Ready for a fresh suite.");
