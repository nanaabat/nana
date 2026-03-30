#!/usr/bin/env node
/**
 * OOO CLI — minimal local anchor for Esi vaults (Time Machine).
 * Vocabulary: Vault, Commit, Branch, Merge, Jump, Chronicle (see docs/ooo-vocabulary.md).
 */
const fs = require("fs");
const path = require("path");

const pkg = require("../package.json");

function usage() {
  process.stdout.write(`ooo ${pkg.version} — OOO local tooling (Esi)

Vocabulary: Vault (not “repository”), Jump (checkout), Chronicle (history)

Commands:
  ooo init [--web-origin <url>]   Write .ooo/config.json here
  ooo version                     Print version
  ooo help                        This help

After creating a vault on the web, paste vault id into .ooo/config.json or use desktop to link.
`);
}

function parseArgs(argv) {
  const out = { webOrigin: process.env.ESI_WEB_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "" };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--web-origin" && argv[i + 1]) {
      out.webOrigin = argv[i + 1];
      i += 1;
    }
  }
  return out;
}

function initCmd(argv) {
  const { webOrigin } = parseArgs(argv);
  const cwd = process.cwd();
  const oooDir = path.join(cwd, ".ooo");
  const configPath = path.join(oooDir, "config.json");

  if (fs.existsSync(configPath)) {
    process.stderr.write(`Refusing to overwrite existing ${configPath}\n`);
    process.exit(1);
  }

  fs.mkdirSync(oooDir, { recursive: true });

  const config = {
    schema_version: 1,
    vocabulary: "ooo-v1",
    /** Canonical Echo bundle instance; match GET /api/ooo/engine-manifest named_bundles[].id */
    bundle_id: "OOO-ECHO-r1",
    bundle_code: "OOO-ECHO",
    bundle_revision: 1,
    /** @deprecated Same as bundle_id r1 */
    echo_model_legacy: "OOO-ECHO-v1",
    echo_components: {
      fs: "FS-v1",
      commit: "COMMIT-v1",
      map: "MAP-v1",
      ptr: "PTR-v1",
      merge: "MERGE-v1",
    },
    vault: {
      id: null,
      title: null,
      slug: null,
    },
    web_origin: String(webOrigin || "").replace(/\/+$/, "") || null,
    note:
      "Set vault.id after creating a vault on Esi web; desktop import uses the same API session. Bundle + module version rules: docs/ooo-bundle-revisioning.md",
  };

  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
  process.stdout.write(`Created ${configPath}\n`);
}

const cmd = process.argv[2] || "help";
const rest = process.argv.slice(3);

if (cmd === "version" || cmd === "-v" || cmd === "--version") {
  process.stdout.write(`${pkg.version}\n`);
  process.exit(0);
}

if (cmd === "help" || cmd === "-h" || cmd === "--help") {
  usage();
  process.exit(0);
}

if (cmd === "init") {
  initCmd(rest);
  process.exit(0);
}

usage();
process.exit(1);
