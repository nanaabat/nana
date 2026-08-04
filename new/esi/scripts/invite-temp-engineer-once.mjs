#!/usr/bin/env node
/**
 * One-off: invite a temporary engineer (agreement sign link + optional email).
 *
 * Usage:
 *   node scripts/invite-temp-engineer-once.mjs --email=someone@example.com --name="Full Name"
 *
 * Loads .env.local / .env.test.local / .env.main.local. Never prints secrets.
 */
import crypto from "node:crypto";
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
    const key = m[1];
    let val = m[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile(path.join(ROOT, ".env.local"));
loadEnvFile(path.join(ROOT, ".env.test.local"));
loadEnvFile(path.join(ROOT, ".env.main.local"));

function arg(name, fallback = "") {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}

const email = (arg("email") || "asare.joachim@gmail.com").trim().toLowerCase();
const name = (arg("name") || "Joachim Asare").trim();
const appUrl = (
  process.env.NEXT_PUBLIC_APP_URL ||
  process.env.ESI_APP_URL ||
  "https://tryesi.com"
).replace(/\/$/, "");

const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
  process.env.SUPABASE_URL?.trim() ||
  "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in env files.");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const token = crypto.randomUUID();
const now = new Date().toISOString();
const systems = "GitHub, OOO models, and product documents as authorized by Esi.";

const { data: existing, error: findErr } = await admin
  .from("temporary_engineer_access")
  .select("*")
  .eq("email", email)
  .in("status", ["invited", "active"])
  .order("created_at", { ascending: false })
  .limit(1)
  .maybeSingle();

if (findErr) {
  console.error(
    "Lookup failed (apply migration 20260803220000_temporary_engineer_access.sql first):",
    findErr.message,
  );
  process.exit(1);
}

if (existing?.status === "active") {
  console.log("Already active:", email, "id=", existing.id);
  console.log("Portal:", `${appUrl}/engineer`);
  process.exit(0);
}

let row;
if (existing?.status === "invited") {
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .update({
      name,
      agreement_sign_token: token,
      agreement_email_sent_at: now,
      systems_in_scope: systems,
      compensation_summary: "Unpaid / limited voluntary assistance",
      invited_by: "script:invite-temp-engineer-once",
      updated_at: now,
    })
    .eq("id", existing.id)
    .select("*")
    .maybeSingle();
  if (error || !data) {
    console.error("Update failed:", error?.message ?? "no row");
    process.exit(1);
  }
  row = data;
  console.log("Updated invite for", email);
} else {
  const { data, error } = await admin
    .from("temporary_engineer_access")
    .insert({
      name,
      email,
      status: "invited",
      agreement_sign_token: token,
      agreement_email_sent_at: now,
      systems_in_scope: systems,
      compensation_summary: "Unpaid / limited voluntary assistance",
      invited_by: "script:invite-temp-engineer-once",
    })
    .select("*")
    .maybeSingle();
  if (error || !data) {
    console.error("Insert failed:", error?.message ?? "no row");
    process.exit(1);
  }
  row = data;
  console.log("Created invite for", email);
}

const signUrl = `${appUrl}/legal/temporary-engineer-sign?token=${encodeURIComponent(token)}`;
console.log("id:", row.id);
console.log("sign_url:", signUrl);
console.log("portal:", `${appUrl}/engineer`);

const resendKey = process.env.ESI_RESEND_API_KEY?.trim();
const from = process.env.ESI_EMAIL_FROM?.trim();
if (!resendKey || !from) {
  console.log("Email skipped (ESI_RESEND_API_KEY / ESI_EMAIL_FROM not set). Copy sign_url above.");
  process.exit(0);
}

const subject = "Esi: sign temporary engineer access agreement";
const text = `Temporary Engineer Access Agreement

Hi ${name.split(" ")[0] || name},

Esi (Aba, Inc) invited you for temporary engineer access.

1. Sign in with this email: ${email}
2. Open your personal sign link and accept the agreement:
${signUrl}

After you sign, use the engineer portal (not Admin OS):
${appUrl}/engineer

Key terms:
- Temporary, revocable access. No Admin OS.
- Keep product, code, and docs confidential.
- Work product and contributions belong to Aba, Inc.

Esi · Aba, Inc
admin@tryesi.com`;

const html = `<p>Hi ${name.split(" ")[0] || name},</p>
<p>Esi (Aba, Inc) invited you for <strong>temporary engineer access</strong>.</p>
<ol>
<li>Sign in with <strong>${email}</strong></li>
<li>Accept the agreement on your personal sign page</li>
</ol>
<p><a href="${signUrl}">Sign agreement →</a></p>
<p>After signing: <a href="${appUrl}/engineer">${appUrl}/engineer</a> (not Admin OS).</p>`;

const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${resendKey}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    from,
    to: [email],
    reply_to: "admin@tryesi.com",
    subject,
    text,
    html,
  }),
});

if (!res.ok) {
  const body = await res.text();
  console.error("Email send failed:", res.status, body.slice(0, 300));
  process.exit(1);
}
const sent = await res.json();
console.log("email_id:", sent.id || "sent");
