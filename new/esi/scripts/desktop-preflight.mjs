#!/usr/bin/env node

const DEFAULTS = {
  testBase: "https://esi-test.vercel.app",
  mainBase: "https://tryesi.com",
  timeoutMs: 20000,
  mode: "both",
};

function log(msg) {
  process.stdout.write(`${msg}\n`);
}
function warn(msg) {
  process.stderr.write(`${msg}\n`);
}
function fail(msg) {
  process.stderr.write(`${msg}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  const out = {
    mode: DEFAULTS.mode,
    testBase: process.env.TEST_ESI_WEB_BASE_URL || DEFAULTS.testBase,
    mainBase: process.env.MAIN_ESI_WEB_BASE_URL || DEFAULTS.mainBase,
    timeoutMs: Number(process.env.DESKTOP_GATES_TIMEOUT_MS || DEFAULTS.timeoutMs),
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--mode" && argv[i + 1]) {
      out.mode = argv[i + 1];
      i += 1;
    } else if (arg === "--test-base" && argv[i + 1]) {
      out.testBase = argv[i + 1];
      i += 1;
    } else if (arg === "--main-base" && argv[i + 1]) {
      out.mainBase = argv[i + 1];
      i += 1;
    } else if (arg === "--timeout-ms" && argv[i + 1]) {
      out.timeoutMs = Number(argv[i + 1]);
      i += 1;
    } else if (arg === "--help" || arg === "-h") {
      log(
        [
          "Usage: node scripts/desktop-preflight.mjs [options]",
          "",
          "Options:",
          "  --mode <test|main|both>       Which checks to run (default: both)",
          "  --test-base <url>             Test web base URL (default: https://esi-test.vercel.app)",
          "  --main-base <url>             Main web base URL (default: https://tryesi.com)",
          "  --timeout-ms <number>         Per-request timeout in ms (default: 20000)",
          "",
          "Env overrides:",
          "  TEST_ESI_WEB_BASE_URL, MAIN_ESI_WEB_BASE_URL, DESKTOP_GATES_TIMEOUT_MS",
        ].join("\n")
      );
      process.exit(0);
    }
  }
  return out;
}

function normalizeBase(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

function parseLatestYmlVersionAndPath(text) {
  const version = text.match(/^\s*version:\s*([^\s#]+)\s*$/m)?.[1]?.trim() || "";
  let pathVal = text.match(/^\s*path:\s*(.+?)\s*$/m)?.[1]?.trim() || "";
  if (!pathVal) {
    pathVal = text.match(/^\s*-\s*url:\s*(.+?)\s*$/m)?.[1]?.trim() || "";
  }
  if ((pathVal.startsWith('"') && pathVal.endsWith('"')) || (pathVal.startsWith("'") && pathVal.endsWith("'"))) {
    pathVal = pathVal.slice(1, -1).trim();
  }
  return { version, installerPath: pathVal };
}

function toSemverTuple(v) {
  const cleaned = String(v || "").trim().replace(/^v/i, "").split("-")[0];
  const m = cleaned.match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function compareSemver(a, b) {
  const av = toSemverTuple(a);
  const bv = toSemverTuple(b);
  if (!av || !bv) return null;
  for (let i = 0; i < 3; i += 1) {
    if (av[i] > bv[i]) return 1;
    if (av[i] < bv[i]) return -1;
  }
  return 0;
}

async function get(url, timeoutMs, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { redirect: "manual", cache: "no-store", ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function statusOkish(status) {
  return status >= 200 && status < 400;
}

function encodeAssetPath(pathValue) {
  return pathValue
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

async function runTestChecks(base, timeoutMs) {
  log(`[desktop-preflight] TEST checks: ${base}`);

  const infoRes = await get(`${base}/api/desktop/info`, timeoutMs);
  if (!statusOkish(infoRes.status)) {
    throw new Error(`/api/desktop/info returned ${infoRes.status}`);
  }
  const info = await infoRes.json().catch(() => null);
  if (!info || typeof info !== "object") {
    throw new Error("/api/desktop/info did not return JSON");
  }

  const ymlRes = await get(`${base}/api/desktop/updates/windows/x64/latest.yml`, timeoutMs);
  if (!statusOkish(ymlRes.status)) {
    throw new Error(`/api/desktop/updates/windows/x64/latest.yml returned ${ymlRes.status}`);
  }
  const ymlText = await ymlRes.text();
  const parsed = parseLatestYmlVersionAndPath(ymlText);
  if (!parsed.version || !parsed.installerPath) {
    throw new Error("latest.yml missing required version/path");
  }

  const installerUrl = `${base}/api/desktop/updates/windows/${encodeAssetPath(parsed.installerPath)}`;
  const installerRes = await get(installerUrl, timeoutMs);
  if (!statusOkish(installerRes.status)) {
    throw new Error(`installer from latest.yml path returned ${installerRes.status}: ${parsed.installerPath}`);
  }
  const blockmapRes = await get(`${installerUrl}.blockmap`, timeoutMs);
  if (!statusOkish(blockmapRes.status)) {
    throw new Error(`installer blockmap returned ${blockmapRes.status}: ${parsed.installerPath}.blockmap`);
  }

  const dlRes = await get(`${base}/api/desktop/download/windows`, timeoutMs, { method: "HEAD" });
  if (!statusOkish(dlRes.status)) {
    throw new Error(`/api/desktop/download/windows returned ${dlRes.status}`);
  }

  const startRes = await get(`${base}/api/desktop/auth/start`, timeoutMs, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (startRes.status !== 400) {
    throw new Error(`/api/desktop/auth/start expected 400 for empty payload, got ${startRes.status}`);
  }

  const exchangeRes = await get(`${base}/api/desktop/auth/exchange`, timeoutMs, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (exchangeRes.status !== 400) {
    throw new Error(`/api/desktop/auth/exchange expected 400 for empty payload, got ${exchangeRes.status}`);
  }

  // /finalize GET is a success-page / deep-link redirect and should not be treated like an auth failure.
  // The real “finalize auth request” contract is on POST.
  const finalizeRes = await get(`${base}/api/desktop/auth/finalize`, timeoutMs, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ exchange_key_hash: "missing" }),
  });
  // Missing/invalid exchange links are controlled 4xx (often 410) rather than redirects.
  if (![401, 403, 410, 500].includes(finalizeRes.status)) {
    throw new Error(
      `/api/desktop/auth/finalize expected 401/403/410 or 500 for missing session, got ${finalizeRes.status}`,
    );
  }

  const pairingRes = await get(`${base}/api/desktop/pairing/claim`, timeoutMs, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (![400, 401].includes(pairingRes.status)) {
    throw new Error(`/api/desktop/pairing/claim expected 400 or 401 for empty/unauth, got ${pairingRes.status}`);
  }

  log(`[desktop-preflight] TEST OK: version=${parsed.version}, installerPath=${parsed.installerPath}`);
  return parsed.version;
}

async function runMainChecks(mainBase, testBase, timeoutMs) {
  log(`[desktop-preflight] MAIN checks: ${mainBase}`);

  const mainYmlRes = await get(`${mainBase}/api/desktop/updates/windows/x64/latest.yml`, timeoutMs);
  if (!statusOkish(mainYmlRes.status)) {
    throw new Error(`main x64 latest.yml returned ${mainYmlRes.status}`);
  }
  const mainParsed = parseLatestYmlVersionAndPath(await mainYmlRes.text());
  if (!mainParsed.version || !mainParsed.installerPath) {
    throw new Error("main latest.yml missing required version/path");
  }

  const installerUrl = `${mainBase}/api/desktop/updates/windows/${encodeAssetPath(mainParsed.installerPath)}`;
  const installerRes = await get(installerUrl, timeoutMs);
  if (!statusOkish(installerRes.status)) {
    throw new Error(`main installer from latest.yml path returned ${installerRes.status}: ${mainParsed.installerPath}`);
  }
  const blockmapRes = await get(`${installerUrl}.blockmap`, timeoutMs);
  if (!statusOkish(blockmapRes.status)) {
    throw new Error(`main installer blockmap returned ${blockmapRes.status}: ${mainParsed.installerPath}.blockmap`);
  }

  const infoRes = await get(`${mainBase}/api/desktop/info`, timeoutMs);
  if (!statusOkish(infoRes.status)) {
    throw new Error(`main /api/desktop/info returned ${infoRes.status}`);
  }
  const dlRes = await get(`${mainBase}/api/desktop/download/windows`, timeoutMs, { method: "HEAD" });
  if (!statusOkish(dlRes.status)) {
    throw new Error(`main /api/desktop/download/windows returned ${dlRes.status}`);
  }

  const testYmlRes = await get(`${testBase}/api/desktop/updates/windows/x64/latest.yml`, timeoutMs);
  if (!statusOkish(testYmlRes.status)) {
    throw new Error(`test x64 latest.yml returned ${testYmlRes.status}; cannot compare versions`);
  }
  const testParsed = parseLatestYmlVersionAndPath(await testYmlRes.text());
  if (!testParsed.version) {
    throw new Error("test latest.yml missing version; cannot compare");
  }
  const cmp = compareSemver(mainParsed.version, testParsed.version);
  if (cmp == null) {
    throw new Error(`non-semver version found (main=${mainParsed.version}, test=${testParsed.version})`);
  }
  if (cmp < 0) {
    throw new Error(`main version ${mainParsed.version} is older than test ${testParsed.version}`);
  }

  log(
    `[desktop-preflight] MAIN OK: mainVersion=${mainParsed.version}, testVersion=${testParsed.version}, installerPath=${mainParsed.installerPath}`
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = String(args.mode || "").toLowerCase();
  const testBase = normalizeBase(args.testBase);
  const mainBase = normalizeBase(args.mainBase);
  const timeoutMs = Number(args.timeoutMs);

  if (!["test", "main", "both"].includes(mode)) {
    fail(`[desktop-preflight] Invalid --mode "${args.mode}". Use test|main|both.`);
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    fail(`[desktop-preflight] Invalid timeout: ${args.timeoutMs}`);
  }
  if (!testBase.startsWith("http")) {
    fail(`[desktop-preflight] Invalid test base URL: ${testBase}`);
  }
  if (!mainBase.startsWith("http")) {
    fail(`[desktop-preflight] Invalid main base URL: ${mainBase}`);
  }

  try {
    if (mode === "test" || mode === "both") {
      await runTestChecks(testBase, timeoutMs);
    }
    if (mode === "main" || mode === "both") {
      await runMainChecks(mainBase, testBase, timeoutMs);
    }
    log("[desktop-preflight] PASS");
  } catch (err) {
    fail(`[desktop-preflight] FAIL: ${err instanceof Error ? err.message : String(err)}`);
  }
}

main().catch((err) => fail(`[desktop-preflight] FAIL: ${err instanceof Error ? err.message : String(err)}`));
