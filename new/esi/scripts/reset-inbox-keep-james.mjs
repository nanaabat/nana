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
/** Fallback from his Jul 11 application screenshot if warm-join tools are empty. */
const JAMES_FALLBACK = {
  name: "James Musasizi",
  phone: "+19295863355",
  cad_softwares: ["rhino", "grasshopper", "autocad", "photoshop", "indesign"],
  versioning_tools: ["onedrive", "google_drive"],
};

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
  james_warm_join_kept: null,
  james_beta_request_id: null,
  james_reset: false,
  james_created: false,
  smoke_leads_deleted: 0,
  smoke_invite_codes_deleted: 0,
};

// --- 1) Bookings: cancel all active except James kickoff ---
const bookings = await listAll(
  "beta_intro_bookings",
  "id, applicant_email, starts_at, ends_at, status, booking_kind, host_email",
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

// --- 2) Warm joins first (James often lands here when code-queue missed) ---
let warms = await listAll(
  "beta_warm_joins",
  "id, email, name, phone, role, intro_booking_id, kickoff_starts_at, kickoff_ends_at, cad_softwares, versioning_tools, tools_other",
);
if (!warms.length) {
  // Older schema fallback without tools columns
  warms = await listAll(
    "beta_warm_joins",
    "id, email, name, role, intro_booking_id, kickoff_starts_at, kickoff_ends_at",
  );
}
const jamesWarms = warms.filter((w) => isKeep(w.email));
const warmDelete = warms.filter((w) => !isKeep(w.email));
summary.beta_warm_joins_deleted = warmDelete.length;
summary.james_warm_join_kept = jamesWarms[0]
  ? { id: jamesWarms[0].id, role: jamesWarms[0].role, name: jamesWarms[0].name }
  : null;
console.log(
  `\nbeta_warm_joins: keep ${jamesWarms.length}, delete ${warmDelete.length}`,
);
for (const w of jamesWarms) {
  console.log(`  [KEEP] ${w.role} ${w.email} · ${w.name}`);
}
await deleteByIds(
  "beta_warm_joins",
  warmDelete.map((w) => w.id),
);

const jamesWarm = jamesWarms[0] || null;

// --- 3) Beta code requests: delete all except James, then reset/create James ---
const betaReqs = await listAll(
  "beta_code_requests",
  "id, email, name, status, intro_booking_id, intro_call_booked_at, invite_code_id, phone, cad_softwares, versioning_tools, tools_other, warm_join_id",
);
const betaDelete = betaReqs.filter((r) => !isKeep(r.email));
let jamesRows = betaReqs.filter((r) => isKeep(r.email));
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

if (jamesRows.length > 1) {
  console.warn(
    `WARNING: ${jamesRows.length} rows for James — keeping newest, deleting extras`,
  );
  const sorted = [...jamesRows].sort((a, b) =>
    String(b.id).localeCompare(String(a.id)),
  );
  await deleteByIds(
    "beta_code_requests",
    sorted.slice(1).map((r) => r.id),
  );
  jamesRows = [sorted[0]];
}

const cadFromWarm = Array.isArray(jamesWarm?.cad_softwares)
  ? jamesWarm.cad_softwares
  : [];
const verFromWarm = Array.isArray(jamesWarm?.versioning_tools)
  ? jamesWarm.versioning_tools
  : [];

const jamesPayload = {
  email: KEEP_EMAIL,
  name:
    (jamesWarm?.name || jamesRows[0]?.name || JAMES_FALLBACK.name || "").trim() ||
    JAMES_FALLBACK.name,
  phone:
    (jamesWarm?.phone || jamesRows[0]?.phone || JAMES_FALLBACK.phone || "").trim() ||
    JAMES_FALLBACK.phone,
  status: "pending",
  intro_booking_id: jamesBooking?.id || jamesWarm?.intro_booking_id || null,
  intro_call_booked_at:
    jamesBooking?.starts_at ||
    jamesWarm?.kickoff_starts_at ||
    JAMES_KICKOFF_START_UTC,
  intro_host_email: jamesBooking?.host_email || null,
  warm_join_id: jamesWarm?.id || null,
  cad_softwares:
    cadFromWarm.length > 0
      ? cadFromWarm
      : Array.isArray(jamesRows[0]?.cad_softwares) &&
          jamesRows[0].cad_softwares.length
        ? jamesRows[0].cad_softwares
        : JAMES_FALLBACK.cad_softwares,
  versioning_tools:
    verFromWarm.length > 0
      ? verFromWarm
      : Array.isArray(jamesRows[0]?.versioning_tools) &&
          jamesRows[0].versioning_tools.length
        ? jamesRows[0].versioning_tools
        : JAMES_FALLBACK.versioning_tools,
  tools_other: jamesWarm?.tools_other || jamesRows[0]?.tools_other || null,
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
  admin_notes:
    "Reset for launch — ready to resend thank-you / Zoom / agreement / invite",
};

async function upsertJamesBetaRequest() {
  if (jamesRows[0]) {
    console.log(
      `\nReset James beta_code_requests ${jamesRows[0].id} → pending`,
    );
    console.log(`  kickoff: ${jamesPayload.intro_call_booked_at}`);
    console.log(`  CAD: ${(jamesPayload.cad_softwares || []).join(", ")}`);
    if (dryRun) {
      summary.james_beta_request_id = jamesRows[0].id;
      summary.james_reset = true;
      return jamesRows[0].id;
    }
    const { error } = await sb
      .from("beta_code_requests")
      .update(jamesPayload)
      .eq("id", jamesRows[0].id);
    if (error) {
      console.warn(`  full reset failed (${error.message}); trying minimal patch`);
      const minimal = {
        status: "pending",
        name: jamesPayload.name,
        phone: jamesPayload.phone,
        invite_code_id: null,
        processed_at: null,
        processed_by: null,
        email_sent_at: null,
        intro_booking_id: jamesPayload.intro_booking_id,
        intro_call_booked_at: jamesPayload.intro_call_booked_at,
        cad_softwares: jamesPayload.cad_softwares,
        versioning_tools: jamesPayload.versioning_tools,
        warm_join_id: jamesPayload.warm_join_id,
      };
      const { error: err2 } = await sb
        .from("beta_code_requests")
        .update(minimal)
        .eq("id", jamesRows[0].id);
      if (err2) throw new Error(`reset James: ${err2.message}`);
    }
    summary.james_beta_request_id = jamesRows[0].id;
    summary.james_reset = true;
    return jamesRows[0].id;
  }

  console.log(
    `\nNo beta_code_requests for James — creating pending row from warm join / booking`,
  );
  console.log(`  kickoff: ${jamesPayload.intro_call_booked_at}`);
  console.log(`  CAD: ${(jamesPayload.cad_softwares || []).join(", ")}`);
  if (dryRun) {
    summary.james_created = true;
    return null;
  }

  const insertPayloads = [
    jamesPayload,
    {
      email: jamesPayload.email,
      name: jamesPayload.name,
      phone: jamesPayload.phone,
      status: "pending",
      intro_booking_id: jamesPayload.intro_booking_id,
      intro_call_booked_at: jamesPayload.intro_call_booked_at,
      warm_join_id: jamesPayload.warm_join_id,
      cad_softwares: jamesPayload.cad_softwares,
      versioning_tools: jamesPayload.versioning_tools,
      tools_other: jamesPayload.tools_other,
      admin_notes: jamesPayload.admin_notes,
    },
    {
      email: jamesPayload.email,
      name: jamesPayload.name,
      phone: jamesPayload.phone,
      status: "pending",
      intro_booking_id: jamesPayload.intro_booking_id,
      intro_call_booked_at: jamesPayload.intro_call_booked_at,
      cad_softwares: jamesPayload.cad_softwares,
      versioning_tools: jamesPayload.versioning_tools,
    },
    {
      email: jamesPayload.email,
      status: "pending",
      intro_booking_id: jamesPayload.intro_booking_id,
      intro_call_booked_at: jamesPayload.intro_call_booked_at,
    },
  ];

  let lastErr = "";
  for (const payload of insertPayloads) {
    const cleaned = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined) cleaned[k] = v;
    }
    const { data, error } = await sb
      .from("beta_code_requests")
      .insert(cleaned)
      .select("id")
      .maybeSingle();
    if (!error) {
      summary.james_beta_request_id = data?.id || null;
      summary.james_created = true;
      console.log(`  created id=${data?.id}`);
      return data?.id || null;
    }
    lastErr = error.message;
  }
  throw new Error(`create James beta request failed: ${lastErr}`);
}

await upsertJamesBetaRequest();

// --- 4) Head lead applications ---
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

// --- 5) Sales inquiries ---
const sales = await listAll("sales_inquiries", "id, email, company, status");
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

// --- 8) Optional: tip for resend ---
if (doResend && !dryRun) {
  console.log("\n--resend requested: use admin UI 'Resend thank-you + Zoom' or");
  console.log(
    "  POST /api/admin/beta-requests/:id { action: 'resend_onboarding' }",
  );
  console.log(`  james request id: ${summary.james_beta_request_id}`);
  console.log(
    "  (script does not call Resend directly — keeps email send path identical to admin.)",
  );
}

console.log("\n==== RESET SUMMARY ====");
console.log(JSON.stringify(summary, null, 2));
if (dryRun) console.log("Dry-run only — no rows changed.");
else {
  console.log("Done. Inbox should show only James (pending beta_code row).");
  console.log(
    "Next: open /admin/application → Resend thank-you + Zoom → later Send agreement → Accept for beta invite.",
  );
}
