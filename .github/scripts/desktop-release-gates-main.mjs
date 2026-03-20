const fetchFn = global.fetch;
const MAIN = process.env.MAIN_ESI_WEB_BASE_URL;

if (!MAIN) {
  throw new Error("Missing MAIN_ESI_WEB_BASE_URL");
}

async function latestText(base) {
  const url = `${base}/api/desktop/updates/windows/latest.yml`;
  const r = await fetchFn(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`latest.yml fetch failed: ${url} status=${r.status}`);
  return await r.text();
}

function parseLatest(text) {
  const version = (text.match(/^\s*version:\s*([^\s#]+)\s*$/m) || [])[1];
  const filePath = (text.match(/^\s*path:\s*([^\n#]+?)\s*$/m) || [])[1];
  if (!version || !filePath) throw new Error("Could not parse latest.yml");
  return { version, path: filePath.trim() };
}

const stableTxt = await latestText(MAIN);
const stable = parseLatest(stableTxt);

const downloadUrl = `${MAIN}/api/desktop/download/windows`;
const d = await fetchFn(downloadUrl, { cache: "no-store" });
if (!d.ok) throw new Error(`download route failed status=${d.status}`);
const cl = d.headers.get("content-length");
if (!cl || Number(cl) <= 0) throw new Error("Content-Length missing/zero");

console.log(`Main route health passed. latest=${stable.version}`);
