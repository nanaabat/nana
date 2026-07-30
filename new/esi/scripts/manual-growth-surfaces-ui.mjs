#!/usr/bin/env node
/**
 * Manual Playwright walk of public growth surfaces on tryesi.com:
 *   /join-beta, /beta, /contact-sales, /beta-leads, /careers
 *
 *   BASE_URL=https://tryesi.com node scripts/manual-growth-surfaces-ui.mjs
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = (process.env.BASE_URL || process.env.SMOKE_BASE || "https://tryesi.com").replace(
  /\/$/,
  "",
);
const OUT = path.resolve("scripts/out/growth-surfaces-manual");

let failures = 0;

function ok(msg) {
  console.log(`OK    ${msg}`);
}
function fail(msg) {
  failures += 1;
  console.error(`FAIL  ${msg}`);
}

async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  return file;
}

async function goto(page, p) {
  const res = await page.goto(`${BASE}${p}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(900);
  return res;
}

async function bodyText(page) {
  return page.locator("body").innerText();
}

async function checkPage(page, { path: p, name, mustMatch, mustHaveInput }) {
  console.log(`\n→ ${p}`);
  const res = await goto(page, p);
  const status = res?.status() ?? 0;
  const url = page.url();
  const text = await bodyText(page);
  await shot(page, name);

  if (status >= 400) {
    fail(`${p} status ${status}`);
    return;
  }
  if (/Application error|Internal Server Error|Something went wrong/i.test(text)) {
    fail(`${p} error UI`);
    return;
  }
  for (const re of mustMatch) {
    if (!re.test(text)) {
      fail(`${p} missing /${re.source}/ (url=${url})`);
      return;
    }
  }
  if (mustHaveInput) {
    const email = page.locator('input[type="email"], input[name="email"]').first();
    const visible = await email.isVisible().catch(() => false);
    if (!visible) {
      fail(`${p} email input not visible`);
      return;
    }
  }
  ok(`${p} loaded (${status}) → ${url}`);
}

async function interactContactSales(page) {
  console.log("\n→ /contact-sales form interaction");
  await goto(page, "/contact-sales");
  const email = page.locator('input[type="email"]').first();
  await email.waitFor({ state: "visible", timeout: 20_000 });
  await email.fill(`smoke.cs.${Date.now()}@example.com`);
  const company = page.locator('input[name="company"], input[autocomplete="organization"]').first();
  if (await company.isVisible().catch(() => false)) {
    await company.fill("Esi Smoke Co");
  }
  // Topic: prefer select or radio/buttons
  const select = page.locator("select").first();
  if (await select.isVisible().catch(() => false)) {
    const options = await select.locator("option").allTextContents();
    const pick = options.find((o) => o.trim() && !/select|choose/i.test(o));
    if (pick) await select.selectOption({ label: pick });
  } else {
    const topicBtn = page
      .locator('button, [role="radio"], label')
      .filter({ hasText: /enterprise|pricing|demo|pilot|team|sales/i })
      .first();
    if (await topicBtn.isVisible().catch(() => false)) await topicBtn.click();
  }
  const message = page.locator("textarea").first();
  if (await message.isVisible().catch(() => false)) {
    await message.fill("Manual smoke — please ignore.");
  }
  await shot(page, "contact-sales-filled");
  const submit = page.locator('button[type="submit"]').first();
  const enabled = await submit.isEnabled().catch(() => false);
  if (!enabled) {
    // Still OK if topic not picked — page must at least accept typing
    ok("contact-sales form accepts input (submit may need topic)");
    return;
  }
  await submit.click();
  await page.waitForTimeout(2500);
  await shot(page, "contact-sales-after-submit");
  const text = await bodyText(page);
  if (/thank|sent|check your|book|success|email/i.test(text) && !/Could not reach the server/i.test(text)) {
    ok("contact-sales submit reached success/ack UI");
  } else if (/could not|error|try again/i.test(text)) {
    fail(`contact-sales submit error: ${text.slice(0, 160)}`);
  } else {
    ok("contact-sales submit clicked (no hard error)");
  }
}

async function interactCareers(page) {
  console.log("\n→ /careers browse + open role");
  await goto(page, "/careers");
  await shot(page, "careers-index");
  const roleLink = page.locator('a[href^="/careers/"]').filter({ hasNotText: /founder/i }).first();
  if (!(await roleLink.isVisible().catch(() => false))) {
    fail("careers: no role link found");
    return;
  }
  const href = await roleLink.getAttribute("href");
  await roleLink.click();
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(800);
  await shot(page, "careers-role");
  const text = await bodyText(page);
  if (!/apply|role|team|about/i.test(text)) {
    fail(`careers role page thin content (${href})`);
    return;
  }
  ok(`careers opened role ${href}`);

  const apply = page.locator('a[href*="/apply"], button').filter({ hasText: /apply/i }).first();
  if (await apply.isVisible().catch(() => false)) {
    await apply.click();
    await page.waitForTimeout(1000);
    await shot(page, "careers-apply");
    const applyText = await bodyText(page);
    const hasForm =
      (await page.locator('input[type="email"], input[name="email"]').first().isVisible().catch(() => false)) ||
      /apply|resume|email/i.test(applyText);
    if (hasForm) ok("careers apply surface visible");
    else fail("careers apply surface missing form cues");
  } else {
    ok("careers role has no apply CTA (still browsable)");
  }
}

async function interactBeta(page, p, name) {
  console.log(`\n→ ${p} interaction`);
  await goto(page, p);
  await shot(page, name);
  const email = page.locator('input[type="email"], input[name="email"]').first();
  if (await email.isVisible().catch(() => false)) {
    await email.fill(`smoke.beta.${Date.now()}@example.com`);
    ok(`${p} email field filled`);
  }
  // Click a primary role / continue if present
  const role = page
    .locator("button, a, [role='button']")
    .filter({ hasText: /beta|tester|head lead|continue|get started|member/i })
    .first();
  if (await role.isVisible().catch(() => false)) {
    await role.click().catch(() => null);
    await page.waitForTimeout(600);
  }
  await shot(page, `${name}-after`);
  const text = await bodyText(page);
  if (/Application error|Internal Server Error/i.test(text)) fail(`${p} error after interact`);
  else ok(`${p} interactive without crash`);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  console.log(`Manual growth surfaces → ${BASE}\nScreenshots → ${OUT}`);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(45_000);

  await checkPage(page, {
    path: "/join-beta",
    name: "join-beta",
    mustMatch: [/join|beta|invite|esi/i],
    mustHaveInput: false,
  });
  await interactBeta(page, "/join-beta", "join-beta");

  await checkPage(page, {
    path: "/beta",
    name: "beta",
    mustMatch: [/beta|tester|program|email/i],
    mustHaveInput: true,
  });
  await interactBeta(page, "/beta", "beta");

  await checkPage(page, {
    path: "/contact-sales",
    name: "contact-sales",
    mustMatch: [/contact|sales|enterprise|email|company/i],
    mustHaveInput: true,
  });
  await interactContactSales(page);

  await checkPage(page, {
    path: "/contact-sales/book",
    name: "contact-sales-book",
    mustMatch: [/book|link|email|unavailable|missing/i],
    mustHaveInput: false,
  });

  await checkPage(page, {
    path: "/beta-leads",
    name: "beta-leads",
    mustMatch: [/lead|paid|head|beta|apply|email/i],
    mustHaveInput: true,
  });
  await interactBeta(page, "/beta-leads", "beta-leads");

  await checkPage(page, {
    path: "/careers",
    name: "careers",
    mustMatch: [/career|role|join|team|open/i],
    mustHaveInput: false,
  });
  await interactCareers(page);

  // Common aliases / related
  for (const p of ["/join", "/beta-lead"]) {
    console.log(`\n→ alias ${p}`);
    const res = await goto(page, p);
    const status = res?.status() ?? 0;
    const url = page.url();
    await shot(page, `alias-${p.replace(/\//g, "_")}`);
    if (p === "/join" && url.includes("/careers")) ok(`/join → ${url}`);
    else if (p === "/beta-lead" && (status === 404 || url.includes("beta-lead")))
      ok(`/beta-lead → ${status} ${url}`);
    else if (status < 400) ok(`${p} → ${status} ${url}`);
    else fail(`${p} → ${status} ${url}`);
  }

  await browser.close();
  console.log("");
  if (failures) {
    console.error(`${failures} failure(s)`);
    process.exit(1);
  }
  console.log("Manual growth surfaces UI checks passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
