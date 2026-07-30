#!/usr/bin/env node
/**
 * Gate: esi-test and production preview must match before tryesi.com ships.
 *
 * Usage:
 *   node scripts/promote-parity-check.mjs
 *   node scripts/promote-parity-check.mjs --preview https://p4x2q8.tryesi.com
 */

const ESI_TEST_WEB_URL = "https://esi-test.vercel.app";
const ESI_DEV_PREVIEW_WEB_URL = "https://m7k9n2.tryesi.com";
const ESI_BETA_PREVIEW_WEB_URL = "https://p4x2q8.tryesi.com";

const PATHS = [
  "/echo",
  "/api/rhino/setup/version",
  "/api/ooo/session",
  "/api/echo/status",
  "/login",
];

function parseArgs(argv) {
  const out = {
    testBase:
      process.env.TEST_BASE?.trim() ||
      process.env.DEV_BASE?.trim() ||
      ESI_DEV_PREVIEW_WEB_URL,
    previewBase:
      process.env.PREVIEW_BASE?.trim() ||
      process.env.MAIN_BASE?.trim() ||
      ESI_BETA_PREVIEW_WEB_URL,
    allowPreviewAhead: argv.includes("--allow-preview-ahead"),
  };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--test" && argv[i + 1]) {
      out.testBase = argv[i + 1];
      i += 1;
    } else if (argv[i] === "--preview" && argv[i + 1]) {
      out.previewBase = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

function normalizeBase(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

async function fetchStatus(base, path) {
  const res = await fetch(`${base}${path}`, { redirect: "follow", cache: "no-store" });
  return res.status;
}

async function fetchEchoVersion(base) {
  const res = await fetch(`${base}/api/rhino/setup/version`, { cache: "no-store" });
  if (!res.ok) throw new Error(`version HTTP ${res.status}`);
  const json = await res.json();
  return String(json.version || "").trim();
}

async function fetchStripeConfigured(base) {
  const res = await fetch(`${base}/api/billing/estimate?cycle=monthly`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`estimate HTTP ${res.status}`);
  const json = await res.json();
  return Boolean(json.stripeConfigured);
}

async function fetchBillingConfig(base) {
  const res = await fetch(`${base}/api/billing/config`, { cache: "no-store" });
  if (!res.ok) throw new Error(`billing config HTTP ${res.status}`);
  return res.json();
}

function isTryesiProductionHost(base) {
  try {
    const host = new URL(base).hostname;
    return host === "tryesi.com" || host === "www.tryesi.com" || host === "p4x2q8.tryesi.com";
  } catch {
    return false;
  }
}

async function main() {
  const { testBase, previewBase, allowPreviewAhead } = parseArgs(process.argv.slice(2));
  const test = normalizeBase(testBase);
  const preview = normalizeBase(previewBase);

  console.log("=== Promote parity gate ===\n");
  console.log(`test:    ${test}`);
  console.log(`preview: ${preview}\n`);

  let ok = true;

  let testVersion = "";
  let previewVersion = "";
  try {
    testVersion = await fetchEchoVersion(test);
    console.log(`Echo on test:    ${testVersion}`);
  } catch (err) {
    console.error(`FAIL: could not read Echo version on test ${err.message}`);
    ok = false;
  }
  try {
    previewVersion = await fetchEchoVersion(preview);
    console.log(`Echo on preview: ${previewVersion}`);
  } catch (err) {
    console.error(`FAIL: could not read Echo version on preview ${err.message}`);
    ok = false;
  }

  if (testVersion && previewVersion && testVersion !== previewVersion) {
    if (!allowPreviewAhead) {
      console.error(
        `FAIL: Echo mismatch test ${testVersion} vs preview ${previewVersion}. ` +
          "Merge staging → main and deploy beta before promoting tryesi.com.",
      );
      ok = false;
    } else {
      console.warn(
        `WARN: Echo mismatch allowed test ${testVersion} vs preview ${previewVersion}`,
      );
    }
  } else if (testVersion && previewVersion) {
    console.log("OK: Echo versions match");
  }

  try {
    const testStripe = await fetchStripeConfigured(test);
    const previewStripe = await fetchStripeConfigured(preview);
    console.log(`Stripe on test:    ${testStripe ? "configured" : "NOT configured"}`);
    console.log(`Stripe on preview: ${previewStripe ? "configured" : "NOT configured"}`);
    if (!previewStripe) {
      console.error(
        "FAIL: Stripe billing must be configured on the admin-preview host before promoting tryesi.com.",
      );
      ok = false;
    } else if (!testStripe) {
      console.warn(
        "WARN: Stripe is not configured on the developer host fix esi-test env when you can; preview is enough to promote.",
      );
    }
  } catch (err) {
    console.error(`FAIL: billing estimate ${err.message}`);
    ok = false;
  }

  if (isTryesiProductionHost(preview)) {
    try {
      const cfg = await fetchBillingConfig(preview);
      // Public config no longer exposes key mode fingerprints; server-side
      // assertBillingEnvForCheckout already requires live keys on tryesi hosts.
      console.log(
        `Billing config preview: stripeConfigured=${cfg.stripeConfigured} productionHost=${cfg.productionHost}`,
      );
      if (!cfg.stripeConfigured || !cfg.productionHost) {
        console.error(
          "FAIL: tryesi production hosts must report stripeConfigured + productionHost from /api/billing/config.",
        );
        ok = false;
      } else {
        console.log("OK: preview billing is configured on a production host");
      }
    } catch (err) {
      console.error(`FAIL: billing config ${err.message}`);
      ok = false;
    }
  }

  for (const path of ["/checkout", ...PATHS]) {
    try {
      const testStatus = await fetchStatus(test, path);
      const previewStatus = await fetchStatus(preview, path);
      const match = testStatus === previewStatus;
      console.log(`${path}: test ${testStatus} | preview ${previewStatus}${match ? "" : " MISMATCH"}`);
      if (!match) ok = false;
    } catch (err) {
      console.error(`FAIL: ${path} ${err.message}`);
      ok = false;
    }
  }

  if (!ok) {
    console.error("\nParity check failed do not promote tryesi.com yet.");
    process.exit(1);
  }

  console.log("\nParity check passed safe to promote tryesi.com to this build.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
