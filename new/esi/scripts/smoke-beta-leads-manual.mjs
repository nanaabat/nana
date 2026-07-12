/**
 * Manual-path smoke for /beta-leads on production.
 * Usage: node scripts/smoke-beta-leads-manual.mjs
 */
const BASE = (process.env.SMOKE_BASE || "https://tryesi.com").replace(/\/$/, "");
const results = [];

function ok(label, detail = "") {
  results.push({ ok: true, label, detail });
  console.log("PASS", label, detail);
}

function fail(label, detail = "") {
  results.push({ ok: false, label, detail });
  console.error("FAIL", label, detail);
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

console.log(`Manual beta-leads smoke against ${BASE}`);

for (const p of [
  "/beta-leads",
  "/beta-lead",
  "/api/beta/intro-slots?bookingKind=head_lead_screen",
]) {
  const res = await fetch(`${BASE}${p}`, { redirect: "follow" });
  const text = await res.text();
  if (p.startsWith("/api")) {
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // ignore
    }
    if (res.ok && json && Array.isArray(json.slots)) {
      ok(p, `${res.status} slots=${json.slots.length}`);
    } else {
      fail(p, `${res.status} ${text.slice(0, 120)}`);
    }
  } else if (p === "/beta-lead") {
    if (res.status === 404) ok(p, "404 expected (canonical /beta-leads)");
    else if (res.ok) ok(p, `${res.status} loads`);
    else fail(p, String(res.status));
  } else if (res.ok) {
    ok(p, `${res.status} html len=${text.length}`);
  } else {
    fail(p, String(res.status));
  }
}

{
  const html = await (await fetch(`${BASE}/beta-leads`)).text();
  const chunks = [...html.matchAll(/\/_next\/static\/[^"']+\.js/g)].map((m) => m[0]);
  let found = false;
  for (const c of chunks.slice(0, 24)) {
    const js = await (await fetch(`${BASE}${c}`)).text();
    if (
      js.includes("Get paid") ||
      js.includes("head_lead_screen") ||
      js.includes("HeadLeadApply") ||
      js.includes("head-lead-apply")
    ) {
      found = true;
      ok("beta-leads Head Lead UI strings", c);
      break;
    }
  }
  if (!found) fail("beta-leads Head Lead UI strings", "not found");
}

{
  const body = await readJson(
    await fetch(`${BASE}/api/beta/head-lead-apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ email: "smoke-hl@example.com" }),
    }),
  );
  if (body.status >= 400 && body.ctype.includes("json") && (body.json?.code || body.json?.error)) {
    ok("head-lead-apply invalid JSON error", `${body.status} ${body.json.code || ""}`);
  } else {
    fail("head-lead-apply invalid JSON error", `${body.status} ${body.text.slice(0, 160)}`);
  }
}

const stamp = Date.now();
const email = `smoke.hl.${stamp}@example.com`;
const slotsJson = await (
  await fetch(`${BASE}/api/beta/intro-slots?bookingKind=head_lead_screen`)
).json();
const candidates = (slotsJson.slots || [])
  .filter((s) => new Date(s.startsAt || s.starts_at).getTime() > Date.now() + 3600_000)
  .slice(0, 12);

if (!candidates.length) {
  fail("pick future slot", "no slots");
} else {
  let bookingId = null;
  let startsAt = null;
  let holdDetail = "";

  for (const slot of candidates) {
    startsAt = slot.startsAt || slot.starts_at;
    const hold = await readJson(
      await fetch(`${BASE}/api/beta/intro-book`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email, startsAt, bookingKind: "head_lead_screen" }),
      }),
    );
    bookingId =
      hold.json?.bookingId || hold.json?.id || hold.json?.booking?.id || hold.json?.hold?.id || null;
    if (hold.status === 200 && bookingId) {
      ok("picked + held slot", `${startsAt} → ${bookingId}`);
      break;
    }
    holdDetail = `${hold.status} ${hold.text.slice(0, 160)}`;
    bookingId = null;
  }

  if (!bookingId) {
    fail("hold slot", holdDetail || "all candidate slots unavailable");
  } else {
    const applyBody = {
      name: "Smoke Head Lead",
      email,
      cityTimezone: "Boston, ET",
      portfolioUrl: "https://example.com/portfolio",
      whyYou: "Smoke test why you text that is long enough for Head Lead validation path.",
      networks: "Smoke studios and schools network list.",
      bookingId,
      startsAt,
      commitSixMonths: true,
      understandCompAfterCommit: true,
    };

    const apply = await readJson(
      await fetch(`${BASE}/api/beta/head-lead-apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(applyBody),
      }),
    );
    if (apply.status === 200 && (apply.json?.ok || apply.json?.id)) {
      ok("head-lead-apply submit", JSON.stringify(apply.json).slice(0, 220));
    } else {
      fail("head-lead-apply submit", `${apply.status} ${apply.text.slice(0, 280)}`);
    }

    const dup = await readJson(
      await fetch(`${BASE}/api/beta/head-lead-apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(applyBody),
      }),
    );
    if (dup.status === 409 || (dup.status >= 400 && dup.json?.code)) {
      ok("duplicate apply rejected", `${dup.status} ${dup.json?.code || ""}`);
    } else {
      fail("duplicate apply rejected", `${dup.status} ${dup.text.slice(0, 160)}`);
    }

    const slots2 = await (
      await fetch(`${BASE}/api/beta/intro-slots?bookingKind=head_lead_screen`)
    ).json();
    const stillOpen = (slots2.slots || []).some((s) => (s.startsAt || s.starts_at) === startsAt);
    if (!stillOpen) ok("confirmed slot removed from open list", startsAt);
    else fail("confirmed slot removed from open list", "still listed as open");
  }
}

{
  const body = await readJson(
    await fetch(`${BASE}/api/admin/calendar?month=2026-07`, {
      headers: { Accept: "application/json" },
    }),
  );
  if (body.status === 401 || body.status === 403) ok("calendar requires auth", String(body.status));
  else fail("calendar requires auth", `${body.status} ${body.text.slice(0, 120)}`);
}

const failed = results.filter((r) => !r.ok);
console.log("\n==== SUMMARY ====");
console.log(`${results.filter((r) => r.ok).length} passed, ${failed.length} failed`);
if (failed.length) process.exit(1);
