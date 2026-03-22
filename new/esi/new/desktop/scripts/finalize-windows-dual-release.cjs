/**
 * After dist/ contains both x64 + ia32 installers (via collate), writes dual latest.yml
 * files and verifies semver lock. Reads version from package.json.
 */
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
const ESI_ROOT = path.join(ROOT, "..", "..");
const GENERATOR = path.join(ESI_ROOT, "scripts", "generate-desktop-latest-yml.mjs");
const VERIFY = path.join(__dirname, "verify-windows-release-pair.cjs");

function main() {
  process.env.ESI_DESKTOP_VERSION = PKG.version;

  const gen = spawnSync(
    process.execPath,
    [GENERATOR, "--distDir", path.join(ROOT, "dist"), "--strictDual"],
    { stdio: "inherit", cwd: ESI_ROOT, env: process.env }
  );
  if (gen.status !== 0) process.exit(gen.status ?? 1);

  const v = spawnSync(process.execPath, [VERIFY], { stdio: "inherit", cwd: ROOT, env: process.env });
  if (v.status !== 0) process.exit(v.status ?? 1);
}

main();
