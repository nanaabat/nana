#!/usr/bin/env node
/**
 * Manual E2E: submit sales inquiry → hold slot → confirm book on tryesi.
 * Prefers bookToken from submit response; optionally falls back to service-role env.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const BASE = (
  process.argv.includes("--base")
    ? process.argv[process.argv.indexOf("--base") + 1]
    : process.env.SMOKE_BASE || "https://tryesi.com"
).replace(/\/$/, "");

function loadEnvLocal() {
  const candidates = [
    resolve(root, ".env.local"),
    resolve(root, ".env.e2e.local"),
    resolve(root, ".vercel/.env.production.local"),
  ];
  const out = {};
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (!m) continue;
      if (out[m[1]]) continue;
      const v = m[2].replace(/^["']|["']$/g, "").trim();
      if (v) out[m[1]] = v;
    }
  }
  return out;
}

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

function ok(msg) {
  console.log(`OK: ${msg}`);
}

const stamp = Date.now();
const email = `sales-e2e-${stamp}@example.com`;
const company = `E2E Smoke ${stamp}`;

console.log(`E2E contact-sales book against ${BASE}`);
console.log(`Using email ${email}`);

let bookToken = "";
let inquiryId = "";
let startsAt = "";
let bookingId = "";

// 1) Submit inquiry
{
  const res = await fetch(`${BASE}/api/contact-sales`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      email,
      company,
      topic: "pilot",
      message: `manual e2e book test ${stamp}`,
    }),
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    fail(`submit not JSON (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok || !body.ok || !body.inquiryId) {
    fail(`submit failed ${res.status}: ${JSON.stringify(body)}`);
  }
  inquiryId = body.inquiryId;
  bookToken = typeof body.bookToken === "string" ? body.bookToken : "";
  ok(`submit inquiry → ${inquiryId}`);
  if (!bookToken && typeof body.scheduleUrl === "string") {
    try {
      bookToken = new URL(body.scheduleUrl).searchParams.get("token") || "";
    } catch {
      /* ignore */
    }
  }
  if (!bookToken) {
    const env = loadEnvLocal();
    if (env.NEXT_PUBLIC_SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await admin
        .from("sales_inquiries")
        .select("book_token, status")
        .eq("id", inquiryId)
        .maybeSingle();
      if (error) fail(`db read inquiry: ${error.message}`);
      bookToken = data?.book_token || "";
      ok(`book_token loaded from db (status=${data?.status})`);
    }
  }
  if (!bookToken) fail("submit response missing bookToken/scheduleUrl (redeploy needed)");
  ok("book_token present");
}

// 2) Load slots for token
{
  const res = await fetch(
    `${BASE}/api/contact-sales/slots?token=${encodeURIComponent(bookToken)}`,
    { headers: { Accept: "application/json" } },
  );
  const body = await res.json();
  if (!res.ok) fail(`slots ${res.status}: ${JSON.stringify(body)}`);
  if (!Array.isArray(body.slots) || body.slots.length === 0) fail("no open slots returned");
  startsAt = body.slots[0].startsAt;
  ok(`slots → ${body.slots.length} open; pick ${startsAt}`);
}

// 3) Soft-hold (same as UI picker)
{
  const res = await fetch(`${BASE}/api/beta/intro-book`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      email,
      startsAt,
      bookingKind: "sales_demo",
    }),
  });
  const body = await res.json();
  if (res.status === 503 && body.code === "not_configured") {
    ok("hold soft-fallback (not_configured) — will confirm by startsAt");
  } else if (!res.ok) {
    fail(`hold ${res.status}: ${JSON.stringify(body)}`);
  } else {
    bookingId = body.booking?.id || "";
    ok(`hold → bookingId=${bookingId || "(empty)"} status=${body.booking?.status || "?"}`);
  }
}

// 4) Confirm book
{
  const res = await fetch(`${BASE}/api/contact-sales/book`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      token: bookToken,
      startsAt,
      bookingId: bookingId || undefined,
    }),
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    fail(`book confirm not JSON (${res.status}): ${text.slice(0, 240)}`);
  }
  if (!res.ok) fail(`book confirm ${res.status}: ${JSON.stringify(body)}`);
  ok(`book confirm → bookingId=${body.bookingId} startsAt=${body.startsAt}`);
}

// 5) Verify slots endpoint shows booked state
{
  const res = await fetch(
    `${BASE}/api/contact-sales/slots?token=${encodeURIComponent(bookToken)}`,
    { headers: { Accept: "application/json" } },
  );
  const body = await res.json();
  if (!res.ok) fail(`post-book slots ${res.status}: ${JSON.stringify(body)}`);
  if (!body.booking?.startsAt) fail(`expected existing booking on slots: ${JSON.stringify(body)}`);
  ok(`slots after book → booking ${body.booking.id || "(id)"} @ ${body.booking.startsAt}`);
}

console.log(`\nManual E2E PASSED — submit → hold → confirm works on ${BASE}`);
