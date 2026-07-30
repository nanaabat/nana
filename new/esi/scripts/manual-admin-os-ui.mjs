#!/usr/bin/env node
/**
 * Manual Admin OS walkthrough (Playwright) — drives the browser itself.
 * Unauthenticated: redirect next= checks + signup UI + careers.
 * Authenticated (optional): set SMOKE_ADMIN_EMAIL + SMOKE_ADMIN_PASSWORD.
 *
 *   node scripts/manual-admin-os-ui.mjs
 *   BASE_URL=https://p4x2q8.tryesi.com node scripts/manual-admin-os-ui.mjs
 */
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = (process.env.BASE_URL || "https://tryesi.com").replace(/\/$/, "");
const OUT = path.resolve("scripts/out/admin-os-manual");
const EMAIL = process.env.SMOKE_ADMIN_EMAIL || "";
const PASSWORD = process.env.SMOKE_ADMIN_PASSWORD || "";

const CONSOLES = [
  { path: "/admin", expectNext: "/admin", titleBits: ["Consoles", "Admin", "signup", "Sign"] },
  { path: "/admin/ops", expectNext: "/admin/ops", titleBits: ["Ops", "signup", "Sign"] },
  { path: "/admin/finance", expectNext: "/admin/finance", titleBits: ["Finance", "signup", "Sign"] },
  { path: "/admin/people", expectNext: "/admin/people", titleBits: ["People", "signup", "Sign"] },
  { path: "/admin/hr", expectNext: "/admin/hr", titleBits: ["HR", "signup", "Sign"] },
  { path: "/admin/testers", expectNext: "/admin/testers", titleBits: ["Tester", "signup", "Sign"] },
  { path: "/admin/issues", expectNext: "/admin/issues", titleBits: ["Issue", "signup", "Sign"] },
  { path: "/admin/growth", expectNext: "/admin/growth", titleBits: ["Growth", "Beta", "signup", "Sign"] },
  { path: "/admin/landing", expectNext: "/admin/landing", titleBits: ["Landing", "signup", "Sign"] },
  { path: "/admin/products", expectNext: "/admin/products", titleBits: ["Product", "signup", "Sign"] },
  { path: "/admin/access", expectNext: "/admin/access", titleBits: ["Access", "Team", "signup", "Sign"] },
];

const LEGACY = [
  { from: "/admin?tab=people", expectTab: "tab=people" },
  { from: "/admin?tab=beta_testers", expectTab: "tab=beta_testers" },
  { from: "/admin?tab=issue_care", expectTab: "tab=issue_care" },
  { from: "/admin?tab=finance", expectTab: "tab=finance" },
];

function nextFromUrl(url) {
  try {
    const u = new URL(url);
    return u.searchParams.get("next") || u.searchParams.get("redirect") || "";
  } catch {
    return "";
  }
}

function fail(msg) {
  console.error(`FAIL  ${msg}`);
  return false;
}

function ok(msg) {
  console.log(`OK    ${msg}`);
  return true;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  let failures = 0;
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36 EsiManualAdminOs/1.0",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);

  console.log(`Manual Admin OS UI → ${BASE}\nScreenshots → ${OUT}\n`);

  // --- Unauthenticated console redirects ---
  console.log("1) Unauthenticated console redirects");
  for (const c of CONSOLES) {
    const res = await page.goto(`${BASE}${c.path}`, { waitUntil: "domcontentloaded" });
    const finalUrl = page.url();
    const next = nextFromUrl(finalUrl);
    const status = res?.status() ?? 0;
    const body = await page.locator("body").innerText().catch(() => "");
    const shot = path.join(OUT, `unauth-${c.path.replace(/\//g, "_") || "root"}.png`);
    await page.screenshot({ path: shot, fullPage: false });

    if (next !== c.expectNext && !next.startsWith(`${c.expectNext}?`)) {
      failures += 1;
      fail(`${c.path} → next=${next || "(none)"} (want ${c.expectNext}) final=${finalUrl} status=${status}`);
      continue;
    }
    if (next === "/studio") {
      failures += 1;
      fail(`${c.path} fell back to /studio`);
      continue;
    }
    const hasAuthUi =
      /sign\s*up|create account|email|password|log\s*in|sign\s*in/i.test(body) ||
      finalUrl.includes("/signup") ||
      finalUrl.includes("/login");
    if (!hasAuthUi && !body.includes("Consoles")) {
      failures += 1;
      fail(`${c.path} unexpected page body (no auth UI)`);
      continue;
    }
    ok(`${c.path} → next=${next}  [${shot}]`);
  }

  // --- Legacy tabs ---
  console.log("\n2) Legacy ?tab= preserves query in next=");
  for (const { from, expectTab } of LEGACY) {
    await page.goto(`${BASE}${from}`, { waitUntil: "domcontentloaded" });
    const next = nextFromUrl(page.url());
    if (!next.includes(expectTab) && next !== "/admin") {
      // Prefer full tab preservation; /admin alone is weaker but not studio
      if (next === "/studio" || !next.startsWith("/admin")) {
        failures += 1;
        fail(`${from} → next=${next}`);
        continue;
      }
    }
    if (!next.includes(expectTab)) {
      // Soft warn but still OK if admin prefix kept — post-login page remap needs tab
      failures += 1;
      fail(`${from} lost tab in next= (${next})`);
      continue;
    }
    ok(`${from} → next=${next}`);
  }

  // --- Careers public ---
  console.log("\n3) Careers public surface");
  await page.goto(`${BASE}/careers`, { waitUntil: "domcontentloaded" });
  const careersText = await page.locator("body").innerText();
  await page.screenshot({ path: path.join(OUT, "careers.png"), fullPage: false });
  if (!/career|role|apply|join|open/i.test(careersText)) {
    failures += 1;
    fail("/careers missing expected copy");
  } else {
    ok(`/careers rendered (${page.url()})`);
  }

  // --- Signup form for /admin/people next ---
  console.log("\n4) Signup form loads for Admin People deep link");
  await page.goto(`${BASE}/admin/people`, { waitUntil: "networkidle" }).catch(() =>
    page.goto(`${BASE}/admin/people`, { waitUntil: "domcontentloaded" }),
  );
  await page.screenshot({ path: path.join(OUT, "signup-people.png"), fullPage: false });
  const emailInput = page.locator('input[type="email"], input[name="email"]').first();
  const visibleEmail = await emailInput.isVisible().catch(() => false);
  if (!visibleEmail && !page.url().includes("/admin/people")) {
    failures += 1;
    fail("signup email field not visible after /admin/people");
  } else if (visibleEmail) {
    ok("signup email field visible");
  } else {
    ok("already on /admin/people (session?)");
  }

  // --- Optional authenticated walk ---
  if (EMAIL && PASSWORD) {
    console.log("\n5) Authenticated console walk");
    await page.goto(`${BASE}/login?redirect=${encodeURIComponent("/admin")}`, {
      waitUntil: "domcontentloaded",
    });
    await page.fill('input[type="email"], input[name="email"]', EMAIL);
    await page.fill('input[type="password"], input[name="password"]', PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin/, { timeout: 60_000 }).catch(() => null);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: path.join(OUT, "authed-home.png"), fullPage: false });
    const home = await page.locator("body").innerText();
    if (!/Consoles|Admin OS|People|Finance/i.test(home)) {
      failures += 1;
      fail(`login did not reach Admin OS home: ${page.url()}`);
    } else {
      ok(`logged in → ${page.url()}`);
    }

    for (const c of CONSOLES.filter((x) => x.path !== "/admin")) {
      await page.goto(`${BASE}${c.path}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(800);
      const text = await page.locator("body").innerText();
      const shot = path.join(OUT, `authed-${c.path.replace(/\//g, "_")}.png`);
      await page.screenshot({ path: shot, fullPage: false });
      const denied = /not authorized|access denied|sign up|log in/i.test(text) && !/Admin|Console|People|Finance|Ops/i.test(text);
      if (denied || page.url().includes("/signup")) {
        failures += 1;
        fail(`authed ${c.path} blocked: ${page.url()}`);
      } else {
        ok(`authed ${c.path} [${shot}]`);
      }
    }
  } else {
    console.log("\n5) Authenticated walk skipped (set SMOKE_ADMIN_EMAIL + SMOKE_ADMIN_PASSWORD)");
  }

  await browser.close();

  console.log("");
  if (failures) {
    console.error(`${failures} failure(s) in manual Admin OS UI`);
    process.exit(1);
  }
  console.log("Manual Admin OS UI checks passed.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
