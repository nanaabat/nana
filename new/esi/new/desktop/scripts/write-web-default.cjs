/**
 * Writes build/esi-web-default.json for electron-builder extraResources.
 * Packaged apps read this when ESI_WEB_BASE_URL is unset (normal for end users).
 * CI sets ESI_WEB_BASE_URL so test/main installers point at the right host without hardcoding in source.
 */
const fs = require("fs");
const path = require("path");

const out = path.join(__dirname, "..", "build", "esi-web-default.json");
const fromEnv = (process.env.ESI_WEB_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "").trim();
const webBaseUrl = (fromEnv ? fromEnv.replace(/\/+$/, "") : "") || "http://localhost:3000";

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ webBaseUrl }, null, 0), "utf8");
console.log(`[write-web-default] ${webBaseUrl}`);
