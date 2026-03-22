import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

function usage() {
  console.error(
    "Usage: node scripts/generate-desktop-latest-yml.mjs --distDir <path> [--releaseDateIso <iso>] [--strictDual]"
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
const strictDual = process.argv.includes("--strictDual");

if (!distDir) usage();

const absDistDir = path.resolve(process.cwd(), distDir);
if (!fs.existsSync(absDistDir)) {
  throw new Error(`distDir does not exist: ${absDistDir}`);
}

if (!process.env.ESI_DESKTOP_VERSION) {
  throw new Error("Missing env var ESI_DESKTOP_VERSION (desktop semver from package.json).");
}

const expectedVersion = process.env.ESI_DESKTOP_VERSION.trim();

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

function inferArch(exeName) {
  const n = exeName.toLowerCase();
  if (n.includes("windows-x64-setup") || n.includes("windows_x64")) return "x64";
  if (n.includes("windows-ia32-setup") || n.includes("windows_ia32")) return "ia32";
  if (n.includes("windows-arm64-setup")) return "arm64";
  return null;
}

/** electron-builder / electron-updater expect sha512 as base64 of the file hash. */
function sha512Base64(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash("sha512").update(buf).digest("base64");
}

function buildYaml(exePick, blockmapPick) {
  const exeSha512 = sha512Base64(exePick);
  const blockmapSha512 = sha512Base64(blockmapPick);
  const exeName = path.basename(exePick);
  const blockmapName = path.basename(blockmapPick);

  return [
    `version: ${expectedVersion}`,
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
}

/** Pick best single installer (legacy single-arch mode). */
function pickBestPair(pairs) {
  return pairs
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
}

const byArch = new Map();
for (const pair of installerPairs) {
  const exeName = path.basename(pair.exePath);
  const arch = inferArch(exeName);
  if (!arch) continue;
  const existing = byArch.get(arch);
  if (!existing || installerNameScore(exeName) > installerNameScore(path.basename(existing.exePath))) {
    byArch.set(arch, pair);
  }
}

const x64Pair = byArch.get("x64");
const ia32Pair = byArch.get("ia32");

if (strictDual) {
  if (!x64Pair || !ia32Pair) {
    throw new Error(
      `[generate-desktop-latest-yml] --strictDual requires both x64 and ia32 NSIS installers in ${absDistDir}. ` +
        `Found: ${[...byArch.keys()].join(", ") || "none"}`
    );
  }
  const vx = path.basename(x64Pair.exePath).match(/(\d+\.\d+\.\d+)/);
  const vi = path.basename(ia32Pair.exePath).match(/(\d+\.\d+\.\d+)/);
  if (!vx || !vi || vx[1] !== expectedVersion || vi[1] !== expectedVersion) {
    throw new Error(
      `[generate-desktop-latest-yml] Installer filenames must contain semver ${expectedVersion} for both arches.`
    );
  }
}

function writeAll(yaml, relPath) {
  const out = path.join(absDistDir, relPath);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, yaml, "utf8");
  console.log(`Wrote ${path.relative(absDistDir, out)}`);
}

if (strictDual && x64Pair && ia32Pair) {
  const y64 = buildYaml(x64Pair.exePath, x64Pair.blockmapPath);
  const y32 = buildYaml(ia32Pair.exePath, ia32Pair.blockmapPath);

  writeAll(y64, path.join("x64", "latest.yml"));
  writeAll(y32, path.join("ia32", "latest.yml"));
  writeAll(y64, "latest-x64.yml");
  writeAll(y32, "latest-ia32.yml");
  /** Legacy feed: x64 takes priority (same as web default). */
  writeAll(y64, "latest.yml");

  console.log(`Generated dual-channel latest.yml files in ${absDistDir} (version ${expectedVersion})`);
} else {
  const best = pickBestPair(installerPairs);
  const yaml = buildYaml(best.exePath, best.blockmapPath);
  fs.writeFileSync(path.join(absDistDir, "latest.yml"), yaml, "utf8");
  console.log(`Generated latest.yml in ${absDistDir} (single-arch mode)`);

  /** Mirror into per-arch paths so OTA + web routes work before ia32 exists. */
  const arch = inferArch(path.basename(best.exePath));
  if (arch === "x64") {
    writeAll(yaml, path.join("x64", "latest.yml"));
    writeAll(yaml, "latest-x64.yml");
  } else if (arch === "ia32") {
    writeAll(yaml, path.join("ia32", "latest.yml"));
    writeAll(yaml, "latest-ia32.yml");
  } else if (arch === "arm64") {
    writeAll(yaml, path.join("arm64", "latest.yml"));
    writeAll(yaml, "latest-arm64.yml");
  }
}
