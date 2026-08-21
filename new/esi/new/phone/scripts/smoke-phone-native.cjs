#!/usr/bin/env node
/**
 * II.I Phone native-shell smoke (CI-safe).
 * Validates Capacitor app id, start URL, and navigation allowlist.
 * Does not require Android Studio or Xcode.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const failures = [];

function ok(msg) {
  process.stdout.write(`ok  ${msg}\n`);
}
function fail(msg) {
  failures.push(msg);
  process.stderr.write(`FAIL ${msg}\n`);
}

function mustExist(rel) {
  const full = path.join(root, rel);
  if (!fs.existsSync(full)) fail(`missing ${rel}`);
  else ok(rel);
  return full;
}

const pkgPath = mustExist("package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const scripts = pkg.scripts || {};
for (const name of ["test:smoke", "android", "ios", "cap:sync", "build:ios"]) {
  if (!scripts[name]) fail(`package.json scripts.${name} missing`);
  else ok(`scripts.${name}`);
}

mustExist("www/index.html");
mustExist("android/build.gradle");
mustExist("scripts/build-ios-ipa.sh");
mustExist("capacitor.config.js");

let config;
try {
  config = require(path.join(root, "capacitor.config.js"));
} catch (err) {
  fail(`capacitor.config.js failed to load: ${err.message || err}`);
}

if (config) {
  if (config.appId !== "com.esi.ii1") fail(`appId must be com.esi.ii1 (got ${config.appId})`);
  else ok(`appId=${config.appId}`);
  if (config.appName !== "II.I") fail(`appName must be II.I (got ${config.appName})`);
  else ok(`appName=${config.appName}`);
  const url = String(config.server?.url || "");
  if (!url.endsWith("/explore")) fail(`server.url must open /explore (got ${url})`);
  else ok(`server.url=${url}`);
  const allow = config.server?.allowNavigation || [];
  if (!allow.includes("tryesi.com") || !allow.includes("*.tryesi.com")) {
    fail("server.allowNavigation must include tryesi.com hosts");
  } else ok("server.allowNavigation tryesi");
}

if (failures.length) {
  process.stderr.write(`\n${failures.length} phone native smoke failure(s)\n`);
  process.exit(1);
}
process.stdout.write("\nii1 phone native smoke ok\n");
