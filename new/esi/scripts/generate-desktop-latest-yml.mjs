import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

function usage() {
  console.error(
    "Usage: node scripts/generate-desktop-latest-yml.mjs --distDir <path> [--releaseDateIso <iso>]"
  );
  process.exit(2);
}

function getArgValue(flag) {
  const i = process.argv.indexOf(flag);
  if (i === -1) return null;
  return process.argv[i + 1] ?? null;
}

const distDir = getArgValue("--distDir");
const releaseDateIso = getArgValue("--releaseDateIso") ?? new Date().toISOString();
if (!distDir) usage();

const absDistDir = path.resolve(process.cwd(), distDir);
if (!fs.existsSync(absDistDir)) {
  throw new Error(`distDir does not exist: ${absDistDir}`);
}

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(p));
      continue;
    }
    if (entry.isFile()) out.push(p);
  }
  return out;
}

const allFiles = walk(absDistDir);
const exeCandidates = allFiles.filter((f) => f.toLowerCase().endsWith(".exe"));
const blockmapCandidates = allFiles.filter((f) => f.toLowerCase().endsWith(".blockmap"));

if (exeCandidates.length === 0) throw new Error(`No .exe found under ${absDistDir}`);
if (blockmapCandidates.length === 0) throw new Error(`No .blockmap found under ${absDistDir}`);

// Ensure we pick an installer artifact, not a raw app exe.
// In electron-builder outputs, installer blockmap is named `<installer.exe>.blockmap`.
const blockmapByBase = new Map(
  blockmapCandidates.map((p) => {
    const base = path.basename(p).replace(/\.blockmap$/i, "");
    return [base.toLowerCase(), p];
  })
);

const installerPairs = exeCandidates
  .map((exePath) => {
    const exeName = path.basename(exePath);
    const blockmapPath = blockmapByBase.get(exeName.toLowerCase());
    return blockmapPath ? { exePath, blockmapPath } : null;
  })
  .filter(Boolean);

if (installerPairs.length === 0) {
  throw new Error(
    `No installer exe with matching .blockmap found under ${absDistDir}.` +
      ` Refusing to publish raw app exe to update feed.`
  );
}

const installerNameScore = (name) => {
  const n = name.toLowerCase();
  if (n.includes(" setup ")) return 3;
  if (n.includes("setup")) return 2;
  return 1;
};

const bestInstallerPair = installerPairs
  .map((pair) => ({
    ...pair,
    exeName: path.basename(pair.exePath),
    size: fs.statSync(pair.exePath).size,
  }))
  .sort((a, b) => {
    const byNameScore = installerNameScore(b.exeName) - installerNameScore(a.exeName);
    if (byNameScore !== 0) return byNameScore;
    return b.size - a.size;
  })[0];

const exePick = bestInstallerPair.exePath;
const blockmapPick = bestInstallerPair.blockmapPath;

function sha512Hex(filePath) {
  const buf = fs.readFileSync(filePath);
  const hash = crypto.createHash("sha512").update(buf).digest("hex");
  return hash;
}

const exeSha512 = sha512Hex(exePick);
const blockmapSha512 = sha512Hex(blockmapPick);
const exeName = path.basename(exePick);
const blockmapName = path.basename(blockmapPick);

// web route parser expects `version:` and `path:` at top-level.
// Our parser also uses `files:` fallback if `path` is missing.
const yaml = [
  `version: ${process.env.ESI_DESKTOP_VERSION ?? ""}`.trimEnd(),
  // Keep `path:` as a plain asset name (GitHub release downloads are by basename).
  `path: ${exeName}`,
  `sha512: ${exeSha512}`,
  `releaseDate: ${releaseDateIso}`,
  `files:`,
  `  - url: ${exeName}`,
  `    sha512: ${exeSha512}`,
  `  - url: ${blockmapName}`,
  `    sha512: ${blockmapSha512}`,
  ``,
].join("\n");

if (!process.env.ESI_DESKTOP_VERSION) {
  // Keep output deterministic but avoid an empty `version` line.
  // CI should always set ESI_DESKTOP_VERSION from package.json.
  throw new Error("Missing env var ESI_DESKTOP_VERSION (desktop semver).");
}

fs.writeFileSync(path.join(absDistDir, "latest.yml"), yaml, "utf8");
console.log(`Generated latest.yml in ${absDistDir}`);

