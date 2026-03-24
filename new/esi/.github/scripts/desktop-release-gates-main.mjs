const DEFAULT_MAIN_BASE = "https://esi-main.vercel.app";
const DEFAULT_TEST_BASE = "https://esi-test.vercel.app";
const mainBase = String(process.env.MAIN_ESI_WEB_BASE_URL || DEFAULT_MAIN_BASE).replace(/\/+$/, "");
const testBase = String(process.env.TEST_ESI_WEB_BASE_URL || DEFAULT_TEST_BASE).replace(/\/+$/, "");
const quickTimeoutMs = Number(process.env.DESKTOP_GATES_QUICK_TIMEOUT_MS || 45000);
const assetTimeoutMs = Number(
  process.env.DESKTOP_GATES_ASSET_TIMEOUT_MS || process.env.DESKTOP_GATES_TIMEOUT_MS || 180000
);

function log(msg) {
  process.stdout.write(`${msg}\n`);
}
function fail(msg) {
  process.stderr.write(`${msg}\n`);
  process.exit(1);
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
async function get(url, init = {}, ms = quickTimeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { redirect: "manual", ...init, signal: controller.signal, cache: "no-store" });
  } finally {
    clearTimeout(timer);
  }
}

function discardBody(res) {
  try {
    void res.body?.cancel?.();
  } catch {
    // ignore
  }
}
function statusOkish(status) {
  return status >= 200 && status < 400;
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

try {
  log(`[desktop-release-gates-main] Running gates against main=${mainBase}`);

  const mainYmlRes = await get(`${mainBase}/api/desktop/updates/windows/x64/latest.yml`);
  if (!statusOkish(mainYmlRes.status)) {
    fail(`[desktop-release-gates-main] main x64 latest.yml is ${mainYmlRes.status} (expected 2xx/3xx).`);
  }
  const mainYml = await mainYmlRes.text();
  const mainInfo = parseLatestYmlVersionAndPath(mainYml);
  if (!mainInfo.version || !mainInfo.installerPath) {
    fail("[desktop-release-gates-main] main latest.yml missing required version/path.");
  }

  // Verify installer + blockmap referenced by main feed exist.
  const encodedInstallerPath = mainInfo.installerPath
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const installerUrl = `${mainBase}/api/desktop/updates/windows/${encodedInstallerPath}`;
  const installerRes = await get(installerUrl, {}, assetTimeoutMs);
  if (!statusOkish(installerRes.status)) {
    fail(
      `[desktop-release-gates-main] main installer from latest.yml path not reachable: ${installerRes.status} (${mainInfo.installerPath}).`
    );
  }
  discardBody(installerRes);
  const blockmapRes = await get(`${installerUrl}.blockmap`, {}, assetTimeoutMs);
  if (!statusOkish(blockmapRes.status)) {
    fail(
      `[desktop-release-gates-main] main installer blockmap not reachable: ${blockmapRes.status} (${mainInfo.installerPath}.blockmap).`
    );
  }
  discardBody(blockmapRes);

  const infoRes = await get(`${mainBase}/api/desktop/info`);
  if (!statusOkish(infoRes.status)) {
    fail(`[desktop-release-gates-main] /api/desktop/info on main is ${infoRes.status}.`);
  }

  const downloadRes = await get(`${mainBase}/api/desktop/download/windows`, { method: "HEAD" });
  if (!statusOkish(downloadRes.status)) {
    fail(`[desktop-release-gates-main] /api/desktop/download/windows on main is ${downloadRes.status}.`);
  }

  // Ensure main is not older than test channel.
  const testYmlRes = await get(`${testBase}/api/desktop/updates/windows/x64/latest.yml`);
  if (!statusOkish(testYmlRes.status)) {
    fail(`[desktop-release-gates-main] test x64 latest.yml is ${testYmlRes.status}; cannot compare versions safely.`);
  }
  const testYml = await testYmlRes.text();
  const testInfo = parseLatestYmlVersionAndPath(testYml);
  if (!testInfo.version) {
    fail("[desktop-release-gates-main] test latest.yml missing version; cannot compare versions.");
  }
  const cmp = compareSemver(mainInfo.version, testInfo.version);
  if (cmp == null) {
    fail(
      `[desktop-release-gates-main] Non-semver version detected (main=${mainInfo.version}, test=${testInfo.version}).`
    );
  }
  if (cmp < 0) {
    fail(
      `[desktop-release-gates-main] main version (${mainInfo.version}) is older than test (${testInfo.version}).`
    );
  }

  log(
    `[desktop-release-gates-main] OK: main version=${mainInfo.version}, test version=${testInfo.version}, installerPath=${mainInfo.installerPath}`
  );
  process.exit(0);
} catch (err) {
  const e = err instanceof Error ? err : null;
  const msg = e?.message ?? String(err);
  const hint =
    e?.name === "AbortError" || /aborted/i.test(msg)
      ? ` (timeouts: quick=${quickTimeoutMs}ms asset=${assetTimeoutMs}ms; set DESKTOP_GATES_QUICK_TIMEOUT_MS / DESKTOP_GATES_ASSET_TIMEOUT_MS)`
      : "";
  fail(`[desktop-release-gates-main] FAILED: ${msg}${hint}`);
}
