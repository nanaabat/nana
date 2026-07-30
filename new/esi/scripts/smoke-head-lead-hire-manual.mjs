/**
 * Manual Head Lead hire → agreement → sign → pay-rate smoke against tryesi.com.
 *
 * Covers public apply, sign-link API, auth gates, and agreed-pay copy.
 * Does NOT require admin cookies (admin actions assert 401/403).
 *
 * Usage:
 *   node scripts/smoke-head-lead-hire-manual.mjs
 *   node scripts/smoke-head-lead-hire-manual.mjs --base https://tryesi.com
 *
 * Optional (full admin path):
 *   SMOKE_ADMIN_COOKIE="sb-...=..." node scripts/smoke-head-lead-hire-manual.mjs --admin
 *   SMOKE_ADMIN_BEARER="<access_token>" node scripts/smoke-head-lead-hire-manual.mjs --admin
 *   Or mint bearer from service role:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... ESI_ADMIN_EMAILS=you@... \
 *     node scripts/smoke-head-lead-hire-manual.mjs --admin
 */

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const BASE = (
  (baseIdx >= 0 ? args[baseIdx + 1] : null) ||
  process.env.SMOKE_BASE ||
  "https://tryesi.com"
).replace(/\/$/, "");
const WITH_ADMIN = args.includes("--admin") || Boolean(process.env.SMOKE_ADMIN_COOKIE) || Boolean(process.env.SMOKE_ADMIN_BEARER) || Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
const ADMIN_COOKIE = process.env.SMOKE_ADMIN_COOKIE || "";
let ADMIN_BEARER = process.env.SMOKE_ADMIN_BEARER || "";

async function mintAdminBearerFromServiceRole() {
  if (ADMIN_BEARER) return ADMIN_BEARER;
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const adminEmails = (process.env.ESI_ADMIN_EMAILS || "")
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (!url || !serviceKey || !adminEmails.length) return "";

  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const email = adminEmails[0];
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email,
  });
  if (error || !data?.properties?.hashed_token) {
    throw new Error(`generateLink failed: ${error?.message || "no hashed_token"}`);
  }
  const anon = createClient(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || serviceKey,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const verified = await anon.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: "email",
  });
  if (verified.error || !verified.data.session?.access_token) {
    throw new Error(`verifyOtp failed: ${verified.error?.message || "no session"}`);
  }
  return verified.data.session.access_token;
}

const results = [];

function ok(label, detail = "") {
  results.push({ ok: true, label, detail });
  console.log("PASS", label, detail ? `· ${detail}` : "");
}

function fail(label, detail = "") {
  results.push({ ok: false, label, detail });
  console.error("FAIL", label, detail ? `· ${detail}` : "");
}

async function readJson(res) {
  const text = await res.text();
  const ctype = res.headers.get("content-type") || "";
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // ignore
  }
  return { status: res.status, ctype, text, json };
}

function adminHeaders(extra = {}) {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    ...(ADMIN_COOKIE ? { Cookie: ADMIN_COOKIE } : {}),
    ...(ADMIN_BEARER ? { Authorization: `Bearer ${ADMIN_BEARER}` } : {}),
    ...extra,
  };
}

console.log(`Head Lead hire manual smoke against ${BASE}`);
if (WITH_ADMIN) {
  try {
    ADMIN_BEARER = await mintAdminBearerFromServiceRole();
  } catch (e) {
    console.error("WARN mint admin bearer:", e instanceof Error ? e.message : e);
  }
}
console.log(
  ADMIN_COOKIE || ADMIN_BEARER
    ? `Admin auth: ${ADMIN_COOKIE ? "cookie" : "bearer"}`
    : "Admin auth: none (auth gates only)",
);
const hasAdminAuth = Boolean(ADMIN_COOKIE || ADMIN_BEARER);

// --- Public pages ---
for (const p of ["/beta-leads", "/legal/head-lead-agreement", "/legal/head-lead-sign"]) {
  const res = await fetch(`${BASE}${p}`, { redirect: "follow" });
  if (res.ok) ok(`GET ${p}`, String(res.status));
  else fail(`GET ${p}`, String(res.status));
}

{
  const html = await (await fetch(`${BASE}/beta-leads`)).text();
  const needles = [
    "Get paid to train",
    "managed",
    "agreement",
    "Apply",
  ];
  const hit = needles.filter((n) => html.toLowerCase().includes(n.toLowerCase()));
  if (hit.length >= 2) ok("beta-leads marketing copy", hit.join(", "));
  else fail("beta-leads marketing copy", `hits=${hit.join(",") || "none"}`);
}

{
  const html = await (await fetch(`${BASE}/legal/head-lead-agreement`)).text();
  if (/Agreed Rate|managed|per.*tester|Lead share/i.test(html)) {
    ok("legal agreement uses configurable Agreed Rate language");
  } else {
    fail("legal agreement Agreed Rate language", html.slice(0, 120));
  }
  if (/\$2\.50 per hour/i.test(html)) {
    fail("legal agreement still hardcodes $2.50/hr", "should be Agreed Rate");
  } else {
    ok("legal agreement no hard-coded $2.50/hr");
  }
}

// --- Sign API (public token lookup) ---
{
  const body = await readJson(
    await fetch(`${BASE}/api/beta/head-lead-sign?token=`, { headers: { Accept: "application/json" } }),
  );
  if (body.status >= 400 && body.ctype.includes("json")) {
    ok("sign API missing token → JSON error", `${body.status} ${body.json?.code || ""}`);
  } else fail("sign API missing token", `${body.status} ${body.text.slice(0, 120)}`);
}

{
  const body = await readJson(
    await fetch(`${BASE}/api/beta/head-lead-sign?token=00000000-0000-4000-8000-000000000000`, {
      headers: { Accept: "application/json" },
    }),
  );
  if (body.status === 404 && body.ctype.includes("json")) {
    ok("sign API bad token → 404 JSON", body.json?.code || "");
  } else fail("sign API bad token", `${body.status} ${body.text.slice(0, 120)}`);
}

{
  const body = await readJson(
    await fetch(`${BASE}/api/beta/head-lead-sign`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ token: "00000000-0000-4000-8000-000000000000", accepted: true }),
    }),
  );
  if (body.status >= 400 && body.ctype.includes("json")) {
    ok("sign POST bad token → JSON error", `${body.status} ${body.json?.code || ""}`);
  } else fail("sign POST bad token", `${body.status} ${body.text.slice(0, 120)}`);
}

// --- Apply validation ---
{
  const body = await readJson(
    await fetch(`${BASE}/api/beta/head-lead-apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: "smoke-hl-pay@example.com" }),
    }),
  );
  if (body.status >= 400 && body.ctype.includes("json") && (body.json?.code || body.json?.error)) {
    ok("apply missing fields → JSON error", `${body.status} ${body.json?.code || ""}`);
  } else fail("apply missing fields", `${body.status} ${body.text.slice(0, 160)}`);
}

// --- Auth gates ---
{
  const body = await readJson(
    await fetch(`${BASE}/api/admin/head-lead-applications/00000000-0000-4000-8000-000000000000`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        action: "send_agreement",
        pay_dollars_per_tester: 5,
      }),
    }),
  );
  if (!hasAdminAuth && (body.status === 401 || body.status === 403)) {
    ok("send_agreement requires admin", String(body.status));
  } else if (hasAdminAuth && body.status === 404) {
    ok("send_agreement with admin (fake id → 404)", body.json?.code || "");
  } else if (hasAdminAuth && body.status >= 400) {
    ok("send_agreement with admin (expected error)", `${body.status} ${body.json?.code || ""}`);
  } else fail("send_agreement auth gate", `${body.status} ${body.text.slice(0, 160)}`);
}

{
  const body = await readJson(
    await fetch(`${BASE}/api/lead/hours`, { headers: { Accept: "application/json" } }),
  );
  if (body.status === 401 || body.status === 403) ok("lead/hours requires sign-in", String(body.status));
  else fail("lead/hours auth", `${body.status}`);
}

{
  const body = await readJson(
    await fetch(`${BASE}/api/lead/invites`, { headers: { Accept: "application/json" } }),
  );
  if (body.status === 401 || body.status === 403) ok("lead/invites requires sign-in", String(body.status));
  else fail("lead/invites auth", `${body.status}`);
}

// --- Live apply (creates a real screening + application on prod) ---
const stamp = Date.now();
const email = `smoke.hl.pay.${stamp}@example.com`;

async function pickAndHoldSlot(forEmail) {
  const slotsJson = await (
    await fetch(`${BASE}/api/beta/intro-slots?bookingKind=head_lead_screen`)
  ).json();
  const candidates = (slotsJson.slots || [])
    .filter((s) => new Date(s.startsAt || s.starts_at).getTime() > Date.now() + 5 * 60_000)
    .slice(0, 12);
  if (!candidates.length) return { error: "no open head_lead_screen slots" };

  for (const slot of candidates) {
    const startsAt = slot.startsAt || slot.starts_at;
    const hold = await readJson(
      await fetch(`${BASE}/api/beta/intro-book`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: forEmail, startsAt, bookingKind: "head_lead_screen" }),
      }),
    );
    const bookingId =
      hold.json?.bookingId || hold.json?.id || hold.json?.booking?.id || hold.json?.hold?.id;
    if (hold.status === 200 && bookingId) {
      return { startsAt, bookingId };
    }
    if (hold.status === 409 || hold.json?.code === "slot_unavailable") {
      continue;
    }
    return { error: `${hold.status} ${hold.text.slice(0, 220)}` };
  }
  return { error: "all candidate slots unavailable" };
}

let applicationId = null;
const held = await pickAndHoldSlot(email);

if (held.error) {
  fail("hold screening slot", held.error);
} else {
  ok("picked + held screening slot", `${held.startsAt} · ${held.bookingId}`);

  const apply = await readJson(
    await fetch(`${BASE}/api/beta/head-lead-apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name: "Smoke Head Lead Pay",
        email,
        cityTimezone: "Boston, ET",
        portfolioUrl: "https://example.com/portfolio",
        whyYou: "Smoke test for agreed pay per managed tester flow — long enough why.",
        networks: "Smoke studios network list for Head Lead hire path.",
        bookingId: held.bookingId,
        startsAt: held.startsAt,
        commitSixMonths: true,
        understandCompAfterCommit: true,
      }),
    }),
  );
  applicationId = apply.json?.id || apply.json?.application?.id || null;
  if (apply.status === 200 && (apply.json?.ok || applicationId)) {
    ok("head-lead-apply submit", applicationId || JSON.stringify(apply.json).slice(0, 160));
  } else {
    fail("head-lead-apply submit", `${apply.status} ${apply.text.slice(0, 280)}`);
  }
}

// --- Optional admin path: send agreement @ $5, sign, verify pay on token ---
if (hasAdminAuth && applicationId) {
  const send = await readJson(
    await fetch(`${BASE}/api/admin/head-lead-applications/${applicationId}`, {
      method: "POST",
      headers: adminHeaders(),
      body: JSON.stringify({
        action: "send_agreement",
        pay_dollars_per_tester: 5,
      }),
    }),
  );
  if (send.status === 200 && send.json?.sign_url) {
    ok("admin send_agreement @ $5", `pay=${send.json.pay_cents_per_recruit}`);
    const token = new URL(send.json.sign_url).searchParams.get("token");
    if (!token) {
      fail("extract sign token", send.json.sign_url);
    } else {
      const lookup = await readJson(
        await fetch(`${BASE}/api/beta/head-lead-sign?token=${encodeURIComponent(token)}`, {
          headers: { Accept: "application/json" },
        }),
      );
      if (
        lookup.status === 200 &&
        lookup.json?.pay_cents_per_recruit === 500 &&
        lookup.json?.example_10_testers_cents === 5000
      ) {
        ok("sign lookup shows $5 and $50 for 10", JSON.stringify(lookup.json).slice(0, 160));
      } else {
        fail(
          "sign lookup pay fields",
          `${lookup.status} ${JSON.stringify(lookup.json).slice(0, 220)}`,
        );
      }

      const signed = await readJson(
        await fetch(`${BASE}/api/beta/head-lead-sign`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ token, accepted: true }),
        }),
      );
      if (signed.status === 200 && (signed.json?.ok || signed.json?.status === "signed")) {
        ok("sign agreement", signed.json?.status || "ok");
      } else {
        fail("sign agreement", `${signed.status} ${signed.text.slice(0, 200)}`);
      }

      // Accept without pay should use agreed amount from application
      const accept = await readJson(
        await fetch(`${BASE}/api/admin/head-lead-applications/${applicationId}`, {
          method: "POST",
          headers: adminHeaders(),
          body: JSON.stringify({ action: "accept" }),
        }),
      );
      if (accept.status === 200 && accept.json?.cohort_id) {
        ok(
          "accept · provision",
          `${accept.json.cohort_id} personal=${accept.json.personal_code || "?"}`,
        );
      } else {
        fail("accept · provision", `${accept.status} ${accept.text.slice(0, 280)}`);
      }
    }
  } else if (send.status === 200) {
    fail("admin send_agreement missing sign_url", JSON.stringify(send.json).slice(0, 200));
  } else {
    fail("admin send_agreement", `${send.status} ${send.text.slice(0, 280)}`);
  }
} else if (WITH_ADMIN && !hasAdminAuth) {
  fail("admin path skipped", "could not mint admin bearer / no SMOKE_ADMIN_COOKIE");
} else {
  ok(
    "admin hire path skipped",
    "set SMOKE_ADMIN_COOKIE / SMOKE_ADMIN_BEARER or service-role env + --admin",
  );
}

const failed = results.filter((r) => !r.ok);
console.log("\n==== SUMMARY ====");
console.log(`${results.filter((r) => r.ok).length} passed, ${failed.length} failed`);
if (failed.length) {
  for (const f of failed) console.error(` - ${f.label}: ${f.detail}`);
  process.exit(1);
}
console.log("All Head Lead hire manual checks passed");
