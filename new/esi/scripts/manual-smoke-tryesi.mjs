/**
 * Manual E2E smoke against tryesi.com (Playwright + API).
 */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.SMOKE_BASE || "https://tryesi.com";
const stamp = Date.now();
const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? ` — ${detail}` : ""}`);
}

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { _raw: text.slice(0, 240) };
  }
  return { status: res.status, json, text };
}

async function releaseHold(email, bookingId) {
  if (!bookingId) return;
  await fetchJson(`${BASE}/api/beta/intro-book`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, bookingId }),
  }).catch(() => undefined);
}

async function holdFirstAvailable(email, bookingKind = "intro") {
  const { status, json } = await fetchJson(`${BASE}/api/beta/intro-slots?horizonDays=21`);
  if (status !== 200 || !json?.slots?.length) {
    throw new Error(`No slots (HTTP ${status})`);
  }
  const counts = {};
  let last = null;
  for (const slot of json.slots.slice(0, 80)) {
    const hold = await fetchJson(`${BASE}/api/beta/intro-book`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, startsAt: slot.startsAt, bookingKind }),
    });
    last = hold;
    const code = hold.json?.code || `http_${hold.status}`;
    counts[code] = (counts[code] || 0) + 1;
    if (hold.status === 200 && hold.json?.booking?.id) {
      return { slot, booking: hold.json.booking, attempts: counts };
    }
  }
  throw new Error(`hold failed after ${Object.values(counts).reduce((a, b) => a + b, 0)} tries: ${JSON.stringify({ counts, last: last?.json })}`);
}

async function apiJoinWarm() {
  const email = `esi.smoke.join.${stamp}@example.com`;
  let bookingId = "";
  try {
    const { slot, booking } = await holdFirstAvailable(email, "intro");
    bookingId = booking.id;
    record("API join-warm hold", true, bookingId);
    const t0 = Date.now();
    const submit = await fetchJson(`${BASE}/api/beta/join-warm`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Esi Smoke Join",
        email,
        phone: "+12025550123",
        role: "beta",
        bookingId,
        startsAt: slot.startsAt,
        testWindows: [{ weekday: 2, hour: 18 }],
        cadSoftwares: ["rhino"],
        versioningTools: ["dropbox"],
      }),
    });
    const ms = Date.now() - t0;
    const ok = submit.status === 200 && submit.json?.ok === true;
    record(
      "API join-warm submit",
      ok && ms < 15000,
      ok
        ? `HTTP 200 in ${ms}ms queued=${submit.json.notifications_queued}`
        : `HTTP ${submit.status} ${JSON.stringify(submit.json)} (${ms}ms)`,
    );
    if (!ok) await releaseHold(email, bookingId);
  } catch (e) {
    record("API join-warm", false, e instanceof Error ? e.message : String(e));
  }
}

async function apiHeadLead() {
  const email = `esi.smoke.lead.${stamp}@example.com`;
  try {
    const { slot, booking } = await holdFirstAvailable(email, "head_lead_screen");
    const t0 = Date.now();
    const submit = await fetchJson(`${BASE}/api/beta/head-lead-apply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Esi Smoke Lead",
        email,
        cityTimezone: "New York ET",
        portfolioUrl: "https://example.com",
        whyYou: "Smoke test why you — enough characters for the validation path.",
        networks: "Smoke networks across studios and schools for outreach.",
        bookingId: booking.id,
        startsAt: slot.startsAt,
        commitSixMonths: true,
        understandCompAfterCommit: true,
      }),
    });
    const ms = Date.now() - t0;
    const ok = submit.status === 200 && submit.json?.ok === true;
    record(
      "API head-lead-apply submit",
      ok && ms < 15000,
      ok
        ? `HTTP 200 in ${ms}ms`
        : `HTTP ${submit.status} ${JSON.stringify(submit.json)} (${ms}ms)`,
    );
    if (!ok) await releaseHold(email, booking.id);
  } catch (e) {
    record("API head-lead-apply", false, e instanceof Error ? e.message : String(e));
  }
}

async function apiContactSales() {
  const t0 = Date.now();
  const res = await fetchJson(`${BASE}/api/contact-sales`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: `esi.smoke.sales.${stamp}@example.com`,
      company: "Esi Smoke Co",
      topic: "pilot",
      message: "Automated smoke — safe to close.",
    }),
  });
  const ms = Date.now() - t0;
  const ok = res.status === 200 && res.json?.ok === true;
  record(
    "API contact-sales submit",
    ok && ms < 15000,
    ok ? `HTTP 200 in ${ms}ms` : `HTTP ${res.status} ${JSON.stringify(res.json)}`,
  );
}

async function apiCareersApply() {
  const slug = "software-engineer-studio-memory";
  const roleTitle = "Software Engineer, Studio Memory";
  const pdfPath = path.join(__dirname, `smoke-resume-${stamp}.pdf`);
  fs.writeFileSync(pdfPath, Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"));

  const form = new FormData();
  form.set("roleSlug", slug);
  form.set("roleTitle", roleTitle);
  form.set("name", "Esi Smoke Career");
  form.set("email", `esi.smoke.job.${stamp}@example.com`);
  form.set("linkedin", "");
  form.set("github", "");
  form.set("projectNote", "Smoke project note with enough detail for careers validation.");
  form.set("visa", "no");
  form.set("referral", "");
  form.set("gender", "");
  form.set("veteran", "");
  form.set("resume", new Blob([fs.readFileSync(pdfPath)], { type: "application/pdf" }), "smoke.pdf");

  const t0 = Date.now();
  const res = await fetch(`${BASE}/api/careers/apply`, { method: "POST", body: form });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { _raw: text.slice(0, 200) };
  }
  const ms = Date.now() - t0;
  const ok = res.status === 200 && json?.ok === true;
  record(
    "API careers/apply submit",
    ok && ms < 20000,
    ok
      ? `HTTP 200 in ${ms}ms app=${json.applicationId}`
      : `HTTP ${res.status} ${JSON.stringify(json)} (${ms}ms)`,
  );
  try {
    fs.unlinkSync(pdfPath);
  } catch {
    /* ignore */
  }
}

async function uiContactSales(page) {
  await page.goto(`${BASE}/contact-sales`, { waitUntil: "networkidle", timeout: 90000 });
  await page.locator('input[type="email"]').fill(`esi.smoke.ui.sales.${stamp}@example.com`);
  await page.locator('input[autocomplete="organization"]').fill("Esi Smoke UI");
  await page.locator("select").selectOption("pilot");
  await page.locator("textarea").fill("UI smoke — close if needed.");
  const t0 = Date.now();
  await page.getByRole("button", { name: /continue/i }).click();
  await page.waitForSelector(".esi-contact-sales-form--success, [role='status']", { timeout: 20000 });
  record("UI contact-sales submit", Date.now() - t0 < 15000, `${Date.now() - t0}ms`);
}

async function uiJoinBeta(page) {
  const email = `esi.smoke.ui.join.${stamp}@example.com`;
  await page.goto(`${BASE}/join-beta`, { waitUntil: "networkidle", timeout: 90000 });
  await page.locator("#join").scrollIntoViewIfNeeded();

  await page.locator("#join input[autocomplete='name']").fill("Esi UI Smoke");
  await page.locator("#join input[type='email']").fill(email);
  const phone = page.locator("#join input[inputmode='tel'], #join input[autocomplete='tel-national']").first();
  await phone.fill("2025550199");
  await page.waitForTimeout(1200);

  // Wait for scheduler to enable
  const slot = page.locator(".esi-beta-intro-scheduler button, #join button").filter({ hasText: /^\s*\d{1,2}:\d{2}\s*(AM|PM)\s*$/i }).first();
  await slot.waitFor({ state: "visible", timeout: 20000 });
  await slot.click();
  await page.waitForTimeout(2500);
  const booked = page.locator(".esi-beta-scheduler--booked").first();
  const slotErr = await page.locator("#join [role='alert']").first().textContent().catch(() => "");
  if (!(await booked.count())) {
    record("UI join-beta slot hold", false, slotErr || "no booked state after pick");
    await page.screenshot({ path: path.join(__dirname, `smoke-join-slot-fail-${stamp}.png`), fullPage: true });
    return;
  }
  record("UI join-beta slot hold", true, ((await booked.textContent()) || "").trim().slice(0, 80) || "booked");

  // Role
  await page.locator(".esi-join-beta__role").filter({ hasText: /Beta member/i }).first().click();
  await page.waitForTimeout(400);

  // Tools — click labels
  await page.locator("label, button").filter({ hasText: /^Rhino$/ }).first().click();
  await page.locator("label, button").filter({ hasText: /Dropbox/i }).first().click();
  await page.waitForTimeout(300);

  // Invite: No — request a beta code
  const noInvite = page
    .locator("#join button.esi-beta-program__choice, #join button")
    .filter({ hasText: /request a beta code|No —/i })
    .first();
  if (await noInvite.count()) {
    await noInvite.click();
  } else {
    await page.getByRole("button", { name: /request a beta code/i }).click();
  }
  await page.waitForTimeout(600);

  // Weekly test hour — only in the test-windows step (not kickoff scheduler)
  const winBtn = page
    .locator(".esi-join-beta__day button")
    .filter({ hasText: /^\s*\d{1,2}:\d{2}\s*(AM|PM)\s*$/i })
    .first();
  if (await winBtn.count()) {
    await winBtn.click();
  }
  await page.waitForTimeout(500);

  const submit = page.getByRole("button", { name: /submit application/i });
  if (!(await submit.count()) || (await submit.isDisabled())) {
    // dump hint
    const text = await page.locator("#join").innerText();
    record("UI join-beta submit ready", false, text.slice(-400).replace(/\s+/g, " "));
    await page.screenshot({ path: path.join(__dirname, `smoke-join-fail-${stamp}.png`), fullPage: true });
    return;
  }
  const t0 = Date.now();
  await submit.click();
  try {
    await page.waitForSelector(".esi-beta-program__success", { timeout: 20000 });
    const ms = Date.now() - t0;
    const alert = await page.locator("[role='alert']").textContent().catch(() => "");
    record("UI join-beta submit", ms < 15000 && !/network error/i.test(alert || ""), `${ms}ms ${alert}`);
  } catch {
    const err = await page.locator("[role='alert'], .esi-beta-program__error").textContent().catch(() => "timeout");
    record("UI join-beta submit", false, err);
    await page.screenshot({ path: path.join(__dirname, `smoke-join-fail-${stamp}.png`), fullPage: true });
  }
}

async function uiHeadLead(page) {
  const email = `esi.smoke.ui.lead.${stamp}@example.com`;
  await page.goto(`${BASE}/beta-leads`, { waitUntil: "networkidle", timeout: 90000 });
  await page.locator("#apply").scrollIntoViewIfNeeded();
  await page.getByLabel(/full name/i).fill("Esi Smoke Lead").catch(async () => {
    await page.locator("#apply input").nth(0).fill("Esi Smoke Lead");
  });
  await page.locator("#apply input[type='email']").fill(email);
  await page.getByLabel(/city|timezone/i).fill("New York, ET").catch(async () => {
    await page.locator("#apply input").nth(2).fill("New York, ET");
  });
  await page.waitForTimeout(1500);
  const slot = page.locator("#apply .esi-beta-scheduler button, #apply button").filter({ hasText: /^\s*\d{1,2}:\d{2}\s*(AM|PM)\s*$/i }).first();
  await slot.click({ timeout: 15000 });
  await page.waitForTimeout(2500);
  const booked = page.locator("#apply .esi-beta-scheduler--booked").first();
  if (!(await booked.count())) {
    const hint = await page.locator("#apply [role='alert'], #apply .esi-head-lead-apply__hint").first().textContent().catch(() => "no hold");
    record("UI head-lead slot hold", false, hint);
    return;
  }
  record("UI head-lead slot hold", true, ((await booked.textContent()) || "").trim().slice(0, 60));
  const areas = page.locator("#apply textarea");
  await areas.nth(0).fill("Smoke why you — detailed enough for validation requirements here.");
  await areas.nth(1).fill("Smoke networks — studios, schools, and local design communities.");
  const checks = page.locator("#apply input[type='checkbox']");
  for (let i = 0; i < (await checks.count()); i++) await checks.nth(i).check();
  const submit = page.getByRole("button", { name: /send application/i });
  if (!(await submit.count()) || (await submit.isDisabled())) {
    const hint = await page.locator(".esi-head-lead-apply__hint").textContent().catch(() => "disabled");
    record("UI head-lead submit", false, hint);
    return;
  }
  const t0 = Date.now();
  await submit.click();
  try {
    await page.waitForSelector(".esi-head-lead-apply__success", { timeout: 20000 });
    record("UI head-lead submit", Date.now() - t0 < 15000, `${Date.now() - t0}ms`);
  } catch {
    const err = await page.locator("[role='alert']").textContent().catch(() => "timeout");
    record("UI head-lead submit", !/network error/i.test(String(err)), String(err));
  }
}

async function uiCareers(page) {
  await page.goto(`${BASE}/careers`, { waitUntil: "networkidle", timeout: 90000 });
  const href = await page.locator('a[href*="/careers/"][href*="/apply"]').first().getAttribute("href").catch(() => null);
  let applyUrl = href;
  if (!applyUrl) {
    const roleHref = await page.locator('a[href^="/careers/"]').first().getAttribute("href");
    if (!roleHref) {
      record("UI careers", false, "no role links");
      return;
    }
    applyUrl = roleHref.endsWith("/apply") ? roleHref : `${roleHref}/apply`;
  }
  await page.goto(`${BASE}${applyUrl.startsWith("http") ? new URL(applyUrl).pathname : applyUrl}`, {
    waitUntil: "networkidle",
    timeout: 90000,
  });
  record("UI careers apply page", true, page.url());

  const pdfPath = path.join(__dirname, `smoke-ui-resume-${stamp}.pdf`);
  fs.writeFileSync(pdfPath, Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"));

  await page.getByRole("textbox", { name: /Email \*/i }).fill(`esi.smoke.ui.job.${stamp}@example.com`);
  await page.locator('input[autocomplete="name"], .esi-careers-apply input').first().fill("Esi Smoke Career");
  await page.locator("textarea").first().fill("Smoke project note with enough detail for careers form validation.");
  // visa
  const visaSelect = page.locator("select").first();
  if (await visaSelect.count()) {
    await visaSelect.selectOption({ index: 1 }).catch(async () => {
      await visaSelect.selectOption("no").catch(() => undefined);
    });
  } else {
    await page.getByLabel(/^no$/i).check().catch(() => undefined);
    await page.locator('input[value="no"]').check().catch(() => undefined);
  }
  await page.locator('input[type="file"]').setInputFiles(pdfPath);
  const submit = page.getByRole("button", { name: /submit application/i });
  if (!(await submit.count()) || (await submit.isDisabled())) {
    record("UI careers submit", false, "submit disabled/missing");
    await page.screenshot({ path: path.join(__dirname, `smoke-careers-fail-${stamp}.png`), fullPage: true });
    return;
  }
  const t0 = Date.now();
  await submit.click();
  try {
    await page.waitForSelector(".esi-careers-apply__success", { timeout: 25000 });
    record("UI careers submit", Date.now() - t0 < 20000, `${Date.now() - t0}ms`);
  } catch {
    const err = await page.locator("[role='alert']").textContent().catch(() => "timeout");
    record("UI careers submit", !/network error/i.test(String(err)), String(err));
  }
  try {
    fs.unlinkSync(pdfPath);
  } catch {
    /* ignore */
  }
}

async function main() {
  console.log(`Base: ${BASE}\n--- API ---`);
  await apiJoinWarm();
  await apiHeadLead();
  await apiContactSales();
  await apiCareersApply();

  console.log("--- UI ---");
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.setDefaultTimeout(25000);
  try {
    await uiContactSales(page);
  } catch (e) {
    record("UI contact-sales", false, e instanceof Error ? e.message : String(e));
  }
  try {
    await uiJoinBeta(page);
  } catch (e) {
    record("UI join-beta", false, e instanceof Error ? e.message : String(e));
  }
  try {
    await uiHeadLead(page);
  } catch (e) {
    record("UI head-lead", false, e instanceof Error ? e.message : String(e));
  }
  try {
    await uiCareers(page);
  } catch (e) {
    record("UI careers", false, e instanceof Error ? e.message : String(e));
  }
  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n=== SUMMARY ${results.filter((r) => r.ok).length}/${results.length} passed ===`);
  for (const f of failed) console.log(` - ${f.name}: ${f.detail}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
