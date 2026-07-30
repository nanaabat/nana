#!/usr/bin/env node
/**
 * Smoke: contact-sales booking API must return JSON errors (never HTML 500).
 * Catches the "Network error booking time" regression where the client
 * failed to parse a non-JSON error body.
 *
 * Usage:
 *   node scripts/smoke-contact-sales-booking.mjs
 *   node scripts/smoke-contact-sales-booking.mjs --base https://tryesi.com
 *   SMOKE_BASE=https://p4x2q8.tryesi.com node scripts/smoke-contact-sales-booking.mjs
 */

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const BASE = (
  (baseIdx >= 0 ? args[baseIdx + 1] : null) ||
  process.env.SMOKE_BASE ||
  process.env.PROD_BASE ||
  process.env.PREVIEW_BASE ||
  "https://tryesi.com"
).replace(/\/$/, "");

let failed = 0;

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  failed += 1;
}

function ok(msg) {
  console.log(`OK: ${msg}`);
}

async function readJson(res) {
  const text = await res.text();
  const ctype = res.headers.get("content-type") || "";
  if (!ctype.includes("application/json")) {
    throw new Error(`expected JSON content-type, got "${ctype}" body=${text.slice(0, 120)}`);
  }
  if (/^\s*</.test(text)) {
    throw new Error(`body looks like HTML: ${text.slice(0, 120)}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`invalid JSON: ${text.slice(0, 120)}`);
  }
}

function assertApiError(body, label) {
  const message = typeof body.message === "string" ? body.message : typeof body.error === "string" ? body.error : "";
  const code = typeof body.code === "string" ? body.code : "";
  if (!message && !code) {
    throw new Error(`${label}: missing code/message in ${JSON.stringify(body).slice(0, 200)}`);
  }
}

async function checkBookInvalidToken() {
  const res = await fetch(`${BASE}/api/contact-sales/book`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      token: "smoke-invalid-token",
      startsAt: new Date(Date.now() + 86400000).toISOString(),
    }),
  });
  const body = await readJson(res);
  assertApiError(body, "book invalid token");
  if (res.status === 200) {
    throw new Error(`book invalid token should not be 200, got ${res.status}`);
  }
  ok(`POST /api/contact-sales/book (invalid token) → ${res.status} JSON`);
}

async function checkBookMissingFields() {
  const res = await fetch(`${BASE}/api/contact-sales/book`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token: "x" }),
  });
  const body = await readJson(res);
  assertApiError(body, "book missing fields");
  if (res.status < 400) {
    throw new Error(`book missing fields should be 4xx, got ${res.status}`);
  }
  ok(`POST /api/contact-sales/book (missing fields) → ${res.status} JSON`);
}

async function checkSlotsMissingToken() {
  const res = await fetch(`${BASE}/api/contact-sales/slots`, {
    headers: { Accept: "application/json" },
  });
  const body = await readJson(res);
  assertApiError(body, "slots missing token");
  if (res.status < 400) {
    throw new Error(`slots missing token should be 4xx, got ${res.status}`);
  }
  ok(`GET /api/contact-sales/slots (no token) → ${res.status} JSON`);
}

async function checkPages() {
  for (const path of ["/contact-sales", "/contact-sales/book"]) {
    const res = await fetch(`${BASE}${path}`, { redirect: "follow" });
    if (res.status === 404) {
      throw new Error(`${path} returned 404`);
    }
    ok(`GET ${path} → ${res.status}`);
  }
}

console.log(`Contact-sales booking smoke against ${BASE}`);

try {
  await checkPages();
  await checkSlotsMissingToken();
  await checkBookMissingFields();
  await checkBookInvalidToken();
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}

console.log("\nAll contact-sales booking smoke checks passed");
