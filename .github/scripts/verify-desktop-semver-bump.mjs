/**
 * Fail the build if Esi Desktop *source or installer config* changed in this push
 * but new/esi/new/desktop/package.json "version" was not updated.
 *
 * Env (set by GitHub Actions):
 *   DESKTOP_SEMVER_BEFORE  — github.event.before (omit or all-zeros => skip)
 *   DESKTOP_SEMVER_SHA     — github.sha (default: HEAD)
 *
 * Optional:
 *   DESKTOP_ROOT — default new/esi/new/desktop
 */
import { execSync } from "node:child_process";

const before = (process.env.DESKTOP_SEMVER_BEFORE || "").trim();
const after = (process.env.DESKTOP_SEMVER_SHA || "HEAD").trim();
const desktopRoot = (process.env.DESKTOP_ROOT || "new/esi/new/desktop").replace(/\\/g, "/").replace(/\/+$/, "");
const pkgRel = `${desktopRoot}/package.json`;

function sh(cmd) {
  return execSync(cmd, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 }).trim();
}

function norm(p) {
  return p.replace(/\\/g, "/");
}

if (!before || /^0+$/.test(before)) {
  console.log(
    "[verify-desktop-semver-bump] Skip: no parent SHA (workflow_dispatch, new branch, or shallow event)."
  );
  process.exit(0);
}

let changedFiles;
try {
  changedFiles = sh(`git diff --name-only ${before} ${after} -- ${desktopRoot}`)
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
} catch (e) {
  console.error("[verify-desktop-semver-bump] git diff failed:", e?.message || e);
  process.exit(1);
}

if (changedFiles.length === 0) {
  console.log("[verify-desktop-semver-bump] OK: no files under", desktopRoot, "in this push.");
  process.exit(0);
}

/** Changes that do not require a new shipped SemVer by themselves. */
function isIgnorable(path) {
  const n = norm(path);
  if (/package-lock\.json$/i.test(n)) return true;
  if (/\.md$/i.test(n)) return true;
  return false;
}

const nonIgnored = changedFiles.filter((f) => !isIgnorable(f));
if (nonIgnored.length === 0) {
  console.log("[verify-desktop-semver-bump] OK: only lockfile/docs under desktop changed.");
  process.exit(0);
}

/** If the only non-ignored change is package.json, allow (version-only or dep-only edits). */
const pkgNorm = norm(pkgRel);
const nonIgnoredBesidesPkg = nonIgnored.filter((f) => norm(f) !== pkgNorm);
if (nonIgnoredBesidesPkg.length === 0) {
  console.log("[verify-desktop-semver-bump] OK: only desktop package.json changed among tracked files.");
  process.exit(0);
}

let pkgDiff = "";
try {
  pkgDiff = sh(`git diff ${before} ${after} -- ${pkgRel}`);
} catch {
  pkgDiff = "";
}

const lines = pkgDiff.split("\n");
const minusVer = lines.find((l) => l.startsWith("-") && !l.startsWith("---") && /"version"\s*:/.test(l));
const plusVer = lines.find((l) => l.startsWith("+") && !l.startsWith("+++") && /"version"\s*:/.test(l));

const versionBumped = Boolean(pkgDiff) && Boolean(plusVer) && minusVer !== plusVer;

if (!versionBumped) {
  console.error(`
[verify-desktop-semver-bump] FAILED

Desktop app paths changed under:
  ${desktopRoot}

…without bumping "version" in:
  ${pkgRel}

Changed files (excluding lock/README-style ignores):
${nonIgnoredBesidesPkg.map((f) => `  - ${f}`).join("\n")}

Fix: bump SemVer in package.json (patch is fine) and commit with your desktop changes.
Docs: new/esi/docs/esi-desktop-shipping-checklist.md · new/esi/docs/esi-desktop-operations.md
`);
  process.exit(1);
}

console.log("[verify-desktop-semver-bump] OK: package.json version updated alongside desktop source changes.");
