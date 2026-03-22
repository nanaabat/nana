import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";

function usageAndExit() {
  console.error(
    "Usage: node scripts/build-web.mjs --env <test|main>\n" +
      "It loads .env.<env>.local and runs `next build` with those values."
  );
  process.exit(2);
}

function parseEnvFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const out = {};

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith("#")) continue;

    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;

    const key = trimmed.slice(0, idx).trim();
    let value = trimmed.slice(idx + 1).trim();

    // Strip surrounding quotes if present: KEY="value"
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key) out[key] = value;
  }

  return out;
}

function getArgValue(flag) {
  const i = process.argv.indexOf(flag);
  if (i === -1) return null;
  return process.argv[i + 1] ?? null;
}

const env = getArgValue("--env");
if (env !== "test" && env !== "main") usageAndExit();

const envFile = path.join(process.cwd(), `.env.${env}.local`);
if (fs.existsSync(envFile)) {
  const parsed = parseEnvFile(envFile);
  // Apply env vars to this process so Next.js inlines NEXT_PUBLIC_* at build-time.
  for (const [k, v] of Object.entries(parsed)) {
    process.env[k] = v;
  }
} else {
  console.warn(
    `Warning: ${envFile} not found. Falling back to existing environment variables for build.`
  );
}

// Baked into the client bundle so test-esi-web (Vercel `esi-test`) can show extra Windows-installer help.
// Override with NEXT_PUBLIC_ESI_SITE_TIER in CI if you use `next build` without this script.
if (!process.env.NEXT_PUBLIC_ESI_SITE_TIER) {
  process.env.NEXT_PUBLIC_ESI_SITE_TIER = env === "test" ? "test" : "main";
}
console.log(`[build-web] NEXT_PUBLIC_ESI_SITE_TIER=${process.env.NEXT_PUBLIC_ESI_SITE_TIER}`);

// Minimal sanity checks so we don't build with missing config.
const required = ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"];
for (const k of required) {
  if (!process.env[k]) {
    console.error(`Missing required env var: ${k}`);
    console.error(
      `Either create ${envFile} (see docs) or set ${k} in the CI/job environment.`
    );
    process.exit(1);
  }
}

const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const child = spawn(npx, ["next", "build"], {
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code) => process.exit(code ?? 0));

