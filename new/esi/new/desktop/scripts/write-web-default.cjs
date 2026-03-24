/**
 * Writes build/esi-web-default.json for electron-builder extraResources.
 * Packaged apps read this when ESI_WEB_BASE_URL is unset (normal for end users).
 * CI sets ESI_WEB_BASE_URL so test/main installers point at the right host without hardcoding in source.
 */
const fs = require("fs");
const path = require("path");

const out = path.join(__dirname, "..", "build", "esi-web-default.json");
const fromEnv = (process.env.ESI_WEB_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();
const isCI =
  process.env.CI === "true" ||
  process.env.GITHUB_ACTIONS === "true" ||
  process.env.GITLAB_CI === "true";

let webBaseUrl;
if (fromEnv) {
  webBaseUrl = fromEnv.replace(/\/+$/, "");
} else if (isCI) {
  console.error(
    "[write-web-default] Refusing to bake a default URL: set ESI_WEB_BASE_URL for this channel (e.g. https://esi-test.vercel.app or https://esi-main.vercel.app). See new/desktop/docs/WEB_BASE_URL.md"
  );
  process.exit(1);
} else {
  webBaseUrl = "http://localhost:3000";
  console.warn(
    "[write-web-default] No ESI_WEB_BASE_URL — writing http://localhost:3000 for local dev installers only. CI builds must set ESI_WEB_BASE_URL."
  );
}

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ webBaseUrl }, null, 0), "utf8");
console.log(`[write-web-default] ${webBaseUrl}`);
