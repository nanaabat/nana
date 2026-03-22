/**
 * Ensures x64 + ia32 installers share the same semver (from package.json) and
 * generated YAML exists for both channels. Run after generate-desktop-latest-yml.mjs.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PKG = path.join(ROOT, "package.json");
const DIST = path.join(ROOT, "dist");

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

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

function main() {
  const { version } = readJson(PKG);
  if (!/^\d+\.\d+\.\d+/.test(version)) {
    throw new Error(`[verify-windows-release-pair] Unexpected package.json version: ${version}`);
  }

  const all = walkFiles(DIST);
  const exes = all.filter((f) => f.toLowerCase().endsWith(".exe"));
  const x64 = exes.find((f) => /Windows-x64-Setup/i.test(path.basename(f)));
  const ia32 = exes.find((f) => /Windows-ia32-Setup/i.test(path.basename(f)));

  if (!x64) throw new Error(`[verify-windows-release-pair] Missing x64 NSIS installer under dist/ (expected *Windows-x64-Setup*).`);
  if (!ia32) throw new Error(`[verify-windows-release-pair] Missing ia32 NSIS installer under dist/ (expected *Windows-ia32-Setup*).`);

  const rx = new RegExp(`Esi-Windows-(?:x64|ia32)-Setup-${version.replace(/\./g, "\\.")}\\.exe`, "i");
  if (!rx.test(path.basename(x64))) {
    throw new Error(
      `[verify-windows-release-pair] x64 filename version mismatch: want ${version} in ${path.basename(x64)}`
    );
  }
  if (!rx.test(path.basename(ia32))) {
    throw new Error(
      `[verify-windows-release-pair] ia32 filename version mismatch: want ${version} in ${path.basename(ia32)}`
    );
  }

  const needYml = [
    path.join(DIST, "x64", "latest.yml"),
    path.join(DIST, "ia32", "latest.yml"),
    path.join(DIST, "latest.yml"),
    path.join(DIST, "latest-x64.yml"),
    path.join(DIST, "latest-ia32.yml"),
  ];
  for (const p of needYml) {
    if (!fs.existsSync(p)) {
      throw new Error(`[verify-windows-release-pair] Missing ${path.relative(ROOT, p)} — run generate-desktop-latest-yml.mjs`);
    }
  }

  const readVer = (p) => {
    const t = fs.readFileSync(p, "utf8");
    const m = t.match(/^\s*version:\s*(\S+)/m);
    return m?.[1]?.trim() ?? null;
  };
  for (const p of needYml) {
    const v = readVer(p);
    if (v !== version) {
      throw new Error(`[verify-windows-release-pair] ${path.basename(p)}: version "${v}" !== package.json "${version}"`);
    }
  }

  console.log(`[verify-windows-release-pair] OK — semver ${version} locked for x64 + ia32.`);
}

main();
