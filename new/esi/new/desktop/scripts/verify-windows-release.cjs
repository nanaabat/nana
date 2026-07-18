/**
 * Verifies a single-arch build in dist/: semver in filename + YAML matches package.json.
 * Use when only x64 (or only ia32) is published — no requirement for the other arch.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const DIST = path.join(ROOT, "dist");
const version = PKG.version;

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) out.push(...walkFiles(p));
    else out.push(p);
  }
  return out;
}

function readVerFromYml(p) {
  if (!fs.existsSync(p)) return null;
  const t = fs.readFileSync(p, "utf8");
  const m = t.match(/^\s*version:\s*(\S+)/m);
  return m?.[1]?.trim() ?? null;
}

function main() {
  if (!/^\d+\.\d+\.\d+/.test(version)) {
    throw new Error(`[verify-windows-release] Bad package.json version: ${version}`);
  }

  const all = walkFiles(DIST);
  const exes = all.filter((f) => f.toLowerCase().endsWith(".exe"));
  const nsis = exes.filter((f) => /Windows-(?:x64|ia32|arm64)-Setup/i.test(path.basename(f)));

  if (nsis.length === 0) {
    throw new Error(
      `[verify-windows-release] No NSIS installer (*Windows-*-Setup-*.exe) under dist/. Run build:win first.`
    );
  }

  const escaped = version.replace(/\./g, "\\.");
  const verRe = new RegExp(`Esi-Windows-(?:x64|ia32|arm64)-Setup-${escaped}\\.exe`, "i");
  for (const p of nsis) {
    if (!verRe.test(path.basename(p))) {
      throw new Error(
        `[verify-windows-release] Installer name must contain semver ${version}: ${path.basename(p)}`
      );
    }
  }

  const rootYml = path.join(DIST, "latest.yml");
  if (!fs.existsSync(rootYml)) {
    throw new Error(`[verify-windows-release] Missing dist/latest.yml — run finalize:win`);
  }
  if (readVerFromYml(rootYml) !== version) {
    throw new Error(`[verify-windows-release] dist/latest.yml version !== package.json ${version}`);
  }

  const primary = nsis[0];
  const base = path.basename(primary).toLowerCase();
  if (base.includes("windows-x64-setup")) {
    const ch = path.join(DIST, "x64", "latest.yml");
    if (!fs.existsSync(ch)) {
      throw new Error(`[verify-windows-release] Missing dist/x64/latest.yml (required for per-arch OTA)`);
    }
    if (readVerFromYml(ch) !== version) {
      throw new Error(`[verify-windows-release] dist/x64/latest.yml version mismatch`);
    }
  } else if (base.includes("windows-ia32-setup")) {
    const ch = path.join(DIST, "ia32", "latest.yml");
    if (!fs.existsSync(ch)) {
      throw new Error(`[verify-windows-release] Missing dist/ia32/latest.yml`);
    }
    if (readVerFromYml(ch) !== version) {
      throw new Error(`[verify-windows-release] dist/ia32/latest.yml version mismatch`);
    }
  }

  // Packaged resources must include app-update.yml or installed Desk OTA hits ENOENT.
  const unpackedCandidates = [
    path.join(DIST, "win-unpacked", "resources", "app-update.yml"),
    path.join(DIST, "win-unpacked", "resources", "app-update.yaml"),
  ];
  const appUpdateYml = unpackedCandidates.find((p) => fs.existsSync(p));
  if (!appUpdateYml) {
    throw new Error(
<<<<<<< HEAD
      "[verify-windows-release] Missing dist/win-unpacked/resources/app-update.yml — OTA will fail with ENOENT. Ensure electron-builder publish is set."
=======
      "[verify-windows-release] Missing dist/win-unpacked/resources/app-update.yml. OTA will fail with ENOENT. Ensure electron-builder publish is set."
>>>>>>> origin/main
    );
  }
  const ymlText = fs.readFileSync(appUpdateYml, "utf8");
  if (!/provider:\s*generic/i.test(ymlText) || !/url:\s*https?:\/\//i.test(ymlText)) {
    throw new Error(`[verify-windows-release] ${path.relative(ROOT, appUpdateYml)} missing provider/url`);
  }
  console.log(`[verify-windows-release] OK app-update.yml (${path.relative(ROOT, appUpdateYml)})`);

  console.log(`[verify-windows-release] OK - ${version} (${nsis.length} installer(s) in dist/)`);
}

main();
