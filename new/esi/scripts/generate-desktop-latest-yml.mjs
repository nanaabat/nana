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

const files = fs.readdirSync(absDistDir);
const exe = files.find((f) => f.toLowerCase().endsWith(".exe"));
const blockmap = files.find((f) => f.toLowerCase().endsWith(".blockmap"));

if (!exe) throw new Error(`No .exe found in ${absDistDir}`);
if (!blockmap) throw new Error(`No .blockmap found in ${absDistDir}`);

function sha512Hex(filePath) {
  const buf = fs.readFileSync(filePath);
  const hash = crypto.createHash("sha512").update(buf).digest("hex");
  return hash;
}

const exePath = path.join(absDistDir, exe);
const blockmapPath = path.join(absDistDir, blockmap);

const exeSha512 = sha512Hex(exePath);
const blockmapSha512 = sha512Hex(blockmapPath);

// web route parser expects `version:` and `path:` at top-level.
// Our parser also uses `files:` fallback if `path` is missing.
const yaml = [
  `version: ${process.env.ESI_DESKTOP_VERSION ?? ""}`.trimEnd(),
  `path: ${exe}`,
  `sha512: ${exeSha512}`,
  `releaseDate: ${releaseDateIso}`,
  `files:`,
  `  - url: ${exe}`,
  `    sha512: ${exeSha512}`,
  `  - url: ${blockmap}`,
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

