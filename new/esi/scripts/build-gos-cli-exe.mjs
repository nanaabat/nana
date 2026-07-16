/**
 * Build standalone Windows gos.exe via pkg (no Node required at runtime).
 * Output: data/gos-cli/gos-win-x64.exe
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cliDir = path.join(root, "packages", "gos-cli");
const outDir = path.join(root, "data", "gos-cli");
const outExe = path.join(outDir, "gos-win-x64.exe");
const entry = path.join(cliDir, "bin", "gos.js");

fs.mkdirSync(outDir, { recursive: true });

const pkgArgs = [
  "--yes",
  "pkg@5.8.1",
  entry,
  "--targets",
  "node18-win-x64",
  "--output",
  outExe,
  "--compress",
  "GZip",
];

console.log("Building", outExe);
const r = spawnSync("npx", pkgArgs, {
  cwd: root,
  stdio: "inherit",
  shell: true,
  env: process.env,
});

if (r.status !== 0) {
  console.error("pkg failed");
  process.exit(r.status || 1);
}

if (!fs.existsSync(outExe)) {
  console.error("Missing output", outExe);
  process.exit(1);
}

const st = fs.statSync(outExe);
console.log(`OK ${outExe} (${Math.round(st.size / 1024)} KB)`);
