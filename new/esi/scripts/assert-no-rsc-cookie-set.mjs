#!/usr/bin/env node
/**
 * Fail if Server Component pages/layouts mutate cookies during render.
 * Cookie writes belong in proxy.ts, route handlers, or Server Actions only.
 *
 * Scans app tree for page.tsx, layout.tsx, template.tsx, default.tsx.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const appDir = join(root, "app");

const TARGET_NAMES = new Set(["page.tsx", "layout.tsx", "template.tsx", "default.tsx"]);

/** Matches cookies().set / cookieStore.set / (await cookies()).set */
const MUTATE_RE =
  /(?:cookieStore|\(\s*await\s+cookies\s*\(\s*\)\s*\)|await\s+cookies\s*\(\s*\)|cookies\s*\(\s*\))\s*\.\s*set\s*\(/;

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (TARGET_NAMES.has(name)) out.push(full);
  }
  return out;
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
}

const files = walk(appDir);
const violations = [];

for (const file of files) {
  const raw = readFileSync(file, "utf8");
  const source = stripComments(raw);
  if (!MUTATE_RE.test(source)) continue;
  const rel = relative(root, file).replace(/\\/g, "/");
  violations.push(rel);
}

if (violations.length) {
  console.error(
    "[assert-no-rsc-cookie-set] Cookie mutation in Server Component pages/layouts is forbidden:",
  );
  for (const v of violations) console.error(`  - ${v}`);
  console.error(
    "Move cookie writes to proxy.ts, app/api/**/route.ts, or app/auth/**/route.ts.",
  );
  process.exit(1);
}

console.log(
  `[assert-no-rsc-cookie-set] OK (${files.length} page/layout files scanned, no cookies().set).`,
);
process.exit(0);
