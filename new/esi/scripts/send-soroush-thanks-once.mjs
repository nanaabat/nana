#!/usr/bin/env node
/**
 * One-off: thank Soroush for this week's meeting + testing.
 * Decrypts ESI_RESEND_* from esi-main via Vercel API (or GH secret fallbacks).
 * Never prints secret values.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TO = "syeganeh@gsd.harvard.edu";
const BOOKING_ID = "9093ba10-695d-4244-8189-a39a223db204";
const TODO_REF = "soroush-thanks-2026-07-23";

const TOKEN = process.env.VERCEL_TOKEN?.trim();
const TEAM_ID = process.env.VERCEL_ORG_ID?.trim();
const MAIN_ID = process.env.VERCEL_PROJECT_ID_ESI_MAIN?.trim();

function loadMeta() {
  try {
    return JSON.parse(
      fs.readFileSync(path.join(__dirname, "..", "vercel-esi-main.project.json"), "utf8"),
    );
  } catch {
    return {};
  }
}

async function decryptEnv(projectId, teamId, keyName) {
  if (!TOKEN || !projectId || !teamId) return null;
  const listUrl = `https://api.vercel.com/v9/projects/${projectId}/env?teamId=${teamId}`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!listRes.ok) {
    console.error("list env failed", listRes.status);
    return null;
  }
  const envs = (await listRes.json()).envs ?? [];
  const row = envs.find((e) => e.key === keyName);
  if (!row?.id) {
    console.error("env key missing on project:", keyName);
    return null;
  }
  const urls = [
    `https://api.vercel.com/v1/projects/${projectId}/env/${row.id}?teamId=${teamId}`,
    `https://api.vercel.com/v9/projects/${projectId}/env/${row.id}?teamId=${teamId}&decrypt=true`,
    `https://api.vercel.com/v10/projects/${projectId}/env/${row.id}?teamId=${teamId}&decrypt=true`,
  ];
  for (const url of urls) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    if (!res.ok) continue;
    const j = await res.json();
    const value = j.value ?? j.decryptedValue ?? "";
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  const listDec = await fetch(
    `https://api.vercel.com/v10/projects/${projectId}/env?teamId=${teamId}&decrypt=true`,
    { headers: { Authorization: `Bearer ${TOKEN}` } },
  );
  if (listDec.ok) {
    const list = (await listDec.json()).envs ?? [];
    const hit = list.find((e) => e.key === keyName);
    const value = hit?.value ?? "";
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

async function resolveResend() {
  const meta = loadMeta();
  const projectId = MAIN_ID || meta.projectId;
  const teamId = TEAM_ID || meta.orgId;

  let apiKey =
    process.env.ESI_MAIN_ESI_RESEND_API_KEY?.trim() ||
    process.env.ESI_RESEND_API_KEY?.trim() ||
    "";
  let from =
    process.env.ESI_MAIN_ESI_EMAIL_FROM?.trim() ||
    process.env.ESI_EMAIL_FROM?.trim() ||
    "";

  if (!apiKey) {
    apiKey = (await decryptEnv(projectId, teamId, "ESI_RESEND_API_KEY")) || "";
  }
  if (!from) {
    from =
      (await decryptEnv(projectId, teamId, "ESI_EMAIL_FROM")) ||
      "Esi <admin@tryesi.com>";
  }

  return { apiKey, from };
}

async function sendEmail({ apiKey, from }) {
  const subject = "Thank you for meeting and testing with us this week";
  const body =
    "Thank you so much for getting on a call with us this week, and for testing. Loved the feedback and excited for next week!";
  const text = `Hi Soroush,\n\n${body}\n\nEsi`;
  const html = `
  <p style="margin:0 0 16px;">Hi Soroush,</p>
  <p style="margin:0 0 16px;">${body}</p>
  <p style="margin:0;">Esi</p>`;

  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [TO],
      reply_to: "admin@tryesi.com",
      subject,
      html,
      text,
    }),
  });
  const data = await r.json();
  if (!r.ok) {
    throw new Error(`resend ${r.status}: ${JSON.stringify(data)}`);
  }
  return data.id;
}

async function markDb(emailId) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    console.log("supabase env missing; skip DB marks");
    return;
  }
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    Prefer: "return=minimal",
  };
  const now = new Date().toISOString();
  await fetch(`${url}/rest/v1/beta_intro_bookings?id=eq.${BOOKING_ID}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ post_meeting_thanks_sent_at: now }),
  });
  await fetch(
    `${url}/rest/v1/esi_ops_todos?source_ref=eq.${encodeURIComponent(TODO_REF)}`,
    {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        status: "done",
        completed_at: now,
        notes: `Sent via Resend id ${emailId} at ${now}`,
      }),
    },
  );
  console.log("marked booking thanks + ops todo done");
}

const { apiKey, from } = await resolveResend();
if (!apiKey) {
  console.error(
    "Could not resolve ESI_RESEND_API_KEY (Vercel decrypt + GH secrets empty)",
  );
  process.exit(1);
}
console.log("from configured:", Boolean(from));
const id = await sendEmail({ apiKey, from });
console.log("sent ok id_len", String(id || "").length);
await markDb(id);
console.log("done");
