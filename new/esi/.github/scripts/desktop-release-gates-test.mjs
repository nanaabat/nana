const DEFAULT_TEST_BASE = "https://esi-test.vercel.app";
const base = String(process.env.TEST_ESI_WEB_BASE_URL || DEFAULT_TEST_BASE).replace(/\/+$/, "");
/** Small JSON/YAML/HEAD/POST gates Vercel cold start can exceed ~20s. */
const quickTimeoutMs = Number(process.env.DESKTOP_GATES_QUICK_TIMEOUT_MS || 45000);
/**
 * Installer + blockmap proxied from GitHub through the web app; allow long TTFB.
 * `DESKTOP_GATES_TIMEOUT_MS` still overrides this alone for backward compatibility.
 */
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

/** Drop response body so the client does not keep downloading multi‑MB installers. */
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
function ensureRoutePresent(name, status, allowed) {
  if (!allowed.includes(status)) {
    fail(`[desktop-release-gates-test] ${name} unexpected status ${status}; allowed: ${allowed.join(", ")}`);
  }
}

try {
  log(`[desktop-release-gates-test] Running gates against ${base}`);

  // Gate: public desktop info should exist and be parseable.
  const infoRes = await get(`${base}/api/desktop/info`);
  if (!statusOkish(infoRes.status)) {
    fail(`[desktop-release-gates-test] /api/desktop/info is ${infoRes.status} (expected 2xx/3xx).`);
  }
  const info = await infoRes.json().catch(() => null);
  if (!info || typeof info !== "object") {
    fail("[desktop-release-gates-test] /api/desktop/info did not return JSON.");
  }

  // Gate: update feed x64 available and well-formed.
  const ymlRes = await get(`${base}/api/desktop/updates/windows/x64/latest.yml`);
  if (!statusOkish(ymlRes.status)) {
    fail(`[desktop-release-gates-test] x64 latest.yml is ${ymlRes.status} (expected 2xx/3xx).`);
  }
  const latestYml = await ymlRes.text();
  const { version, installerPath } = parseLatestYmlVersionAndPath(latestYml);
  if (!version || !installerPath) {
    fail("[desktop-release-gates-test] latest.yml missing required version/path.");
  }

  // Gate: referenced installer + blockmap are downloadable through update route.
  const encodedInstallerPath = installerPath
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  const installerUrl = `${base}/api/desktop/updates/windows/${encodedInstallerPath}`;
  const installerRes = await get(installerUrl, {}, assetTimeoutMs);
  if (!statusOkish(installerRes.status)) {
    fail(
      `[desktop-release-gates-test] installer from latest.yml path not reachable: ${installerRes.status} (${installerPath}).`
    );
  }
  discardBody(installerRes);
  const blockmapRes = await get(`${installerUrl}.blockmap`, {}, assetTimeoutMs);
  if (!statusOkish(blockmapRes.status)) {
    fail(`[desktop-release-gates-test] installer blockmap not reachable: ${blockmapRes.status} (${installerPath}.blockmap).`);
  }
  discardBody(blockmapRes);

  // Gate: download endpoint healthy.
  const downloadRes = await get(`${base}/api/desktop/download/windows`, { method: "HEAD" });
  if (!statusOkish(downloadRes.status)) {
    fail(`[desktop-release-gates-test] /api/desktop/download/windows is ${downloadRes.status} (expected 2xx/3xx).`);
  }

  // Gate: critical auth/pairing routes exist with expected "empty payload" behavior.
  const startRes = await get(`${base}/api/desktop/auth/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  ensureRoutePresent("auth/start", startRes.status, [400]);

  const exchangeRes = await get(`${base}/api/desktop/auth/exchange`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  ensureRoutePresent("auth/exchange", exchangeRes.status, [400]);
  const exchangeText = await exchangeRes.text().catch(() => "");
  // Only flag JWT-looking values. Error copy may mention "refresh_token" as a field name.
  if (/"((?:refresh_|access_)?token)"\s*:\s*"eyJ/i.test(exchangeText)) {
    fail("[desktop-release-gates-test] auth/exchange error body must not leak tokens.");
  }

  const refreshRes = await get(`${base}/api/desktop/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  ensureRoutePresent("auth/refresh", refreshRes.status, [400, 401, 429, 500]);
  const refreshText = await refreshRes.text().catch(() => "");
  if (/"((?:refresh_|access_)?token)"\s*:\s*"eyJ/i.test(refreshText)) {
    fail("[desktop-release-gates-test] auth/refresh error body must not leak tokens.");
  }

  // GET with a hash redirects into /desktop/connect (Cursor-style handoff). done=1 returns HTML.
  const finalizeRes = await get(`${base}/api/desktop/auth/finalize?exchange_key_hash=missing`);
  ensureRoutePresent("auth/finalize", finalizeRes.status, [200, 302, 307, 401, 500]);

  const pairingRes = await get(`${base}/api/desktop/pairing/claim`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  ensureRoutePresent("pairing/claim", pairingRes.status, [400, 401]);

  log(`[desktop-release-gates-test] OK: version=${version}, installerPath=${installerPath}`);
  process.exit(0);
} catch (err) {
  const e = err instanceof Error ? err : null;
  const msg = e?.message ?? String(err);
  const hint =
    e?.name === "AbortError" || /aborted/i.test(msg)
      ? ` (timeouts: quick=${quickTimeoutMs}ms asset=${assetTimeoutMs}ms; set DESKTOP_GATES_QUICK_TIMEOUT_MS / DESKTOP_GATES_ASSET_TIMEOUT_MS)`
      : "";
  fail(`[desktop-release-gates-test] FAILED: ${msg}${hint}`);
}
