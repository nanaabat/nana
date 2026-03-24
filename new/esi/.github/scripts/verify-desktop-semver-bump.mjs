import { execSync } from "node:child_process";

const BEFORE = process.env.DESKTOP_SEMVER_BEFORE || "";
const AFTER = process.env.DESKTOP_SEMVER_SHA || process.env.GITHUB_SHA || "HEAD";

const DESKTOP_ROOT = "new/esi/new/desktop/";
const DESKTOP_PACKAGE_JSON = "new/esi/new/desktop/package.json";
const IGNORED_PATTERNS = [/^new\/esi\/new\/desktop\/.*\.md$/i, /^new\/esi\/new\/desktop\/package-lock\.json$/i];

function log(msg) {
  process.stdout.write(`${msg}\n`);
}

function runGit(command) {
  return execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function isAllZeroSha(sha) {
  return /^0+$/.test(sha);
}

function readVersionAtRef(ref) {
  const text = runGit(`git show ${ref}:${DESKTOP_PACKAGE_JSON}`);
  const match = text.match(/"version"\s*:\s*"([^"]+)"/);
  if (!match) {
    throw new Error(`Unable to parse "version" in ${DESKTOP_PACKAGE_JSON} at ${ref}.`);
  }
  return match[1];
}

try {
  if (!BEFORE || isAllZeroSha(BEFORE)) {
    log("[verify-desktop-semver-bump] Skipped (no valid github.event.before, e.g. workflow_dispatch/new branch).");
    process.exit(0);
  }

  const diffOut = runGit(`git diff --name-only ${BEFORE}..${AFTER}`);
  const changed = diffOut
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const desktopChanges = changed.filter((p) => p.startsWith(DESKTOP_ROOT));
  const gatedDesktopChanges = desktopChanges.filter(
    (p) => !IGNORED_PATTERNS.some((rx) => rx.test(p))
  );

  if (gatedDesktopChanges.length === 0) {
    log("[verify-desktop-semver-bump] No gated desktop source changes. OK.");
    process.exit(0);
  }

  const beforeVersion = readVersionAtRef(BEFORE);
  const afterVersion = readVersionAtRef(AFTER);
  if (beforeVersion === afterVersion) {
    process.stderr.write(
      [
        "[verify-desktop-semver-bump] FAILED: Desktop source changed without version bump.",
        `- Compared refs: ${BEFORE}..${AFTER}`,
        `- package.json version stayed: ${afterVersion}`,
        "- Changed desktop files:",
        ...gatedDesktopChanges.map((p) => `  - ${p}`),
      ].join("\n") + "\n"
    );
    process.exit(1);
  }

  log(
    `[verify-desktop-semver-bump] OK: desktop version bumped ${beforeVersion} -> ${afterVersion} for ${gatedDesktopChanges.length} changed file(s).`
  );
  process.exit(0);
} catch (err) {
  process.stderr.write(
    `[verify-desktop-semver-bump] FAILED: ${err instanceof Error ? err.message : String(err)}\n`
  );
  process.exit(1);
}
