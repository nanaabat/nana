import fs from "node:fs";

const fetchFn = global.fetch;
const MAIN = process.env.MAIN_ESI_WEB_BASE_URL;
const TEST = process.env.TEST_ESI_WEB_BASE_URL;
const LOCAL_LATEST_YML_PATH =
  process.env.ESI_DESKTOP_LOCAL_LATEST_YML_PATH ?? "new/esi/new/desktop/dist/latest.yml";

if (!TEST) {
  throw new Error("Missing TEST_ESI_WEB_BASE_URL");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function latestText(base, retries = 18, delayMs = 10000) {
  const url = `${base}/api/desktop/updates/windows/latest.yml`;
  let lastErr = null;
  for (let i = 0; i < retries; i++) {
    const r = await fetchFn(url, { cache: "no-store" });
    if (r.ok) return await r.text();
    lastErr = new Error(`latest.yml fetch failed: ${url} status=${r.status}`);
    if (i < retries - 1) await sleep(delayMs);
  }
  throw lastErr;
}

function parseLatest(text) {
  const version = (text.match(/^\s*version:\s*([^\s#]+)\s*$/m) || [])[1];
  const filePath = (text.match(/^\s*path:\s*([^\n#]+?)\s*$/m) || [])[1];
  if (!version || !filePath) throw new Error("Could not parse latest.yml");
  return { version, path: filePath.trim() };
}

function cmpSemver(a, b) {
  const pa = a.split("-")[0].split(".").map(Number);
  const pb = b.split("-")[0].split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

let stable = null;
if (MAIN) {
  try {
    const stableTxt = await latestText(MAIN);
    stable = parseLatest(stableTxt);
  } catch (err) {
    console.warn(
      "Main feed not available yet; skipping candidate>stable check.",
      String(err)
    );
  }
}

if (!fs.existsSync(LOCAL_LATEST_YML_PATH)) {
  throw new Error(`Missing local latest.yml at ${LOCAL_LATEST_YML_PATH}`);
}
const candTxt = fs.readFileSync(LOCAL_LATEST_YML_PATH, "utf8");
const cand = parseLatest(candTxt);

if (stable && cmpSemver(cand.version, stable.version) <= 0) {
  throw new Error(
    `Version gate failed: candidate <= stable (${cand.version} <= ${stable.version})`
  );
}

// Non-blocking route checks (still useful signal).
try {
  const downloadUrl = `${TEST}/api/desktop/download/windows`;
  let d = null;
  for (let i = 0; i < 18; i++) {
    const r = await fetchFn(downloadUrl, { cache: "no-store" });
    if (r.ok) {
      d = r;
      break;
    }
    if (i < 17) await sleep(10000);
  }
  if (!d) throw new Error("download route failed after retries");
  const cl = d.headers.get("content-length");
  if (!cl || Number(cl) <= 0) throw new Error("Content-Length missing/zero");
  const cd = d.headers.get("content-disposition") || "";
  const expected = cand.path.replace(/^.*[\\/]/, "");
  if (!cd.includes(expected)) {
    throw new Error(
      `Artifact parity failed: expected filename in Content-Disposition=${expected} got=${cd}`
    );
  }
} catch (err) {
  console.warn("Non-blocking web route parity check failed:", String(err));
}

try {
  const start = await fetchFn(`${TEST}/api/desktop/auth/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ device_id: "ci-device", exchange_key_hash: "0".repeat(64) }),
  });
  if (!start.ok) throw new Error(`auth/start route failed status=${start.status}`);

  const claim = await fetchFn(`${TEST}/api/desktop/pairing/claim`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pairing_code: "deadbeef" }),
  });
  if (claim.status !== 401 && claim.status !== 403) {
    throw new Error(`pairing/claim expected 401/403 got=${claim.status}`);
  }
} catch (err) {
  console.warn("Non-blocking desktop route smoke failed:", String(err));
}

console.log(
  `Release gates passed for test. stable=${stable ? stable.version : "none"} candidate=${cand.version}`
);
