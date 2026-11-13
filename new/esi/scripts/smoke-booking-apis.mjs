#!/usr/bin/env node
/**
 * Smoke matrix for shared booking surfaces.
 * Asserts error responses are JSON (never HTML) so clients don't show
 * false "Network error" on server throws.
 *
 * Usage:
 *   node scripts/smoke-booking-apis.mjs
 *   node scripts/smoke-booking-apis.mjs --base https://p4x2q8.tryesi.com
 */

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const BASE = (
  (baseIdx >= 0 ? args[baseIdx + 1] : null) ||
  process.env.SMOKE_BASE ||
  process.env.PROD_BASE ||
  process.env.PREVIEW_BASE ||
  "https://esixvv.com"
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
    throw new Error(
      `expected JSON content-type, got "${ctype}" status=${res.status} body=${text.slice(0, 120)}`,
    );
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
  const message =
    typeof body.message === "string"
      ? body.message
      : typeof body.error === "string"
        ? body.error
        : "";
  const code = typeof body.code === "string" ? body.code : "";
  if (!message && !code) {
    throw new Error(`${label}: missing code/message in ${JSON.stringify(body).slice(0, 200)}`);
  }
}

async function expectJsonError(label, path, init, minStatus = 400) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init?.headers || {}),
    },
  });
  const body = await readJson(res);
  assertApiError(body, label);
  if (res.status < minStatus) {
    throw new Error(`${label}: expected status >= ${minStatus}, got ${res.status}`);
  }
  ok(`${label} → ${res.status} JSON (${body.code || "no-code"})`);
}

async function expectNot404(label, path) {
  const res = await fetch(`${BASE}${path}`, { redirect: "follow" });
  if (res.status === 404) throw new Error(`${label} returned 404`);
  ok(`${label} → ${res.status}`);
}

console.log(`Booking API smoke matrix against ${BASE}`);

try {
  await expectNot404("GET /contact-sales", "/contact-sales");
  await expectNot404("GET /contact-sales/book", "/contact-sales/book");
  await expectNot404("GET /beta", "/beta");
  await expectNot404("GET /beta-leads", "/beta-leads");
  await expectNot404("GET /admin/application", "/admin/application");

  await expectJsonError(
    "GET /api/contact-sales/slots (no token)",
    "/api/contact-sales/slots",
    { method: "GET" },
  );

  await expectJsonError(
    "POST /api/contact-sales/book (missing fields)",
    "/api/contact-sales/book",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "x" }),
    },
  );

  await expectJsonError(
    "POST /api/contact-sales/book (invalid token)",
    "/api/contact-sales/book",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: "smoke-invalid-token",
        startsAt: new Date(Date.now() + 86400000).toISOString(),
      }),
    },
  );

  await expectJsonError(
    "POST /api/beta/intro-book (missing email)",
    "/api/beta/intro-book",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startsAt: new Date(Date.now() + 86400000).toISOString() }),
    },
  );

  await expectJsonError(
    "POST /api/beta/intro-book (missing slot)",
    "/api/beta/intro-book",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "smoke@example.com" }),
    },
  );

  await expectJsonError(
    "POST /api/careers/interview-book (missing fields)",
    "/api/careers/interview-book",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "smoke@example.com" }),
    },
  );

  await expectJsonError(
    "POST /api/beta/head-lead-apply (missing fields)",
    "/api/beta/head-lead-apply",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "smoke-head-lead@example.com" }),
    },
  );

  await expectJsonError(
    "POST /api/beta/head-lead-apply (no screening / commits)",
    "/api/beta/head-lead-apply",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Smoke Head Lead",
        email: "smoke-head-lead@example.com",
        whyYou: "Smoke test why you text that is long enough for validation.",
        networks: "Smoke test networks list here.",
        commitSixMonths: false,
        understandCompAfterCommit: false,
      }),
    },
  );

  await expectJsonError(
    "POST /api/admin/head-lead-applications/00000000-0000-4000-8000-000000000000 (no auth)",
    "/api/admin/head-lead-applications/00000000-0000-4000-8000-000000000000",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "accept" }),
    },
    401,
  );

  // Slots list should be JSON (200) or JSON error if scheduler unset — never HTML.
  {
    const res = await fetch(`${BASE}/api/beta/intro-slots`, {
      headers: { Accept: "application/json" },
    });
    const body = await readJson(res);
    if (res.ok) {
      if (!Array.isArray(body.slots)) {
        throw new Error("intro-slots 200 without slots array");
      }
      ok(`GET /api/beta/intro-slots → ${res.status} JSON (${body.slots.length} slots)`);
    } else {
      assertApiError(body, "intro-slots error");
      ok(`GET /api/beta/intro-slots → ${res.status} JSON error`);
    }
  }
} catch (err) {
  fail(err instanceof Error ? err.message : String(err));
}

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}

console.log("\nAll booking API smoke checks passed");
